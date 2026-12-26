import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import { createServer as createViteServer } from 'vite';
import { synthesizeNeuralSpeech } from './edgeTts.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const FETCH_TIMEOUT_MS = 6500;
const USER_AGENT = 'MISA-Local-OpenSource/1.0 (https://github.com/misa-local)';

const TTS_VOICE_ALLOWLIST: Record<'fa' | 'en', Record<'female' | 'male', string>> = {
  fa: {
    female: 'fa-IR-DilaraNeural',
    male: 'fa-IR-FaridNeural',
  },
  en: {
    female: 'en-US-AvaNeural',
    male: 'en-US-GuyNeural',
  },
};

const TTS_CACHE_MAX = 40;
const ttsCache = new Map<string, Buffer>();

function normalizeSpeechForTts(raw: string, lang: 'fa' | 'en'): string {
  let text = raw
    .replace(/<[^>]*>/g, ' ')
    .replace(/https?:\/\/\S+/gi, ' ')
    .replace(/[*_`~#|•·]/g, ' ')
    .replace(/[«»"“”]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

  if (lang === 'fa') {
    text = text
      .replace(/ي/g, 'ی')
      .replace(/ك/g, 'ک')
      .replace(/ة/g, 'ه')
      .replace(/[أإ]/g, 'ا')
      .replace(/°C/gi, ' درجه سانتی‌گراد ')
      .replace(/°F/gi, ' درجه فارنهایت ')
      .replace(/km\/h/gi, ' کیلومتر بر ساعت ')
      .replace(/%/g, ' درصد ')
      .replace(/→/g, ' به ')
      .replace(/=/g, ' مساوی ')
      .replace(/\bMISA\b/gi, 'میسا')
      .replace(/\bJARVIS\b/gi, 'میسا')
      .replace(/\s*—\s*/g, '، ')
      .replace(/\s*-\s*/g, '، ')
      .replace(/\s+/g, ' ')
      .trim();
  } else {
    text = text
      .replace(/°C/gi, ' degrees Celsius ')
      .replace(/°F/gi, ' degrees Fahrenheit ')
      .replace(/km\/h/gi, ' kilometers per hour ')
      .replace(/→/g, ' to ')
      .replace(/\s+/g, ' ')
      .trim();
  }

  // Strip any remaining XML-sensitive characters so SSML stays completely safe
  return text.replace(/[<>&]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 580);
}

function setCachedAudio(key: string, buf: Buffer): void {
  if (ttsCache.has(key)) {
    ttsCache.delete(key);
  } else if (ttsCache.size >= TTS_CACHE_MAX) {
    const oldestKey = ttsCache.keys().next().value;
    if (oldestKey) ttsCache.delete(oldestKey);
  }
  ttsCache.set(key, buf);
}

interface SearchResultItem {
  title: string;
  snippet: string;
  url: string;
  domain: string;
}

interface NewsItem {
  title: string;
  url: string;
  source: string;
  publishedAt: string;
}

function decodeHtmlEntities(input: string): string {
  return input
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1')
    .replace(/<[^>]*>/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&nbsp;/g, ' ')
    .replace(/&#(\d+);/g, (_m, dec: string) => {
      const code = Number(dec);
      return Number.isFinite(code) && code > 0 && code < 0x10ffff
        ? String.fromCodePoint(code)
        : '';
    })
    .replace(/\s+/g, ' ')
    .trim();
}

function sanitizeHttpUrl(raw: string | undefined | null): string | null {
  if (!raw || typeof raw !== 'string') return null;
  let candidate = raw.trim();

  // DuckDuckGo HTML redirect URLs often come as //duckduckgo.com/l/?uddg=...
  if (candidate.startsWith('//')) {
    candidate = `https:${candidate}`;
  }
  if (candidate.includes('duckduckgo.com/l/?')) {
    try {
      const parsed = new URL(candidate);
      const uddg = parsed.searchParams.get('uddg');
      if (uddg) {
        candidate = decodeURIComponent(uddg);
      }
    } catch {
      return null;
    }
  }

  try {
    const parsed = new URL(candidate);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
      return null;
    }
    return parsed.toString();
  } catch {
    return null;
  }
}

function extractDomain(urlStr: string): string {
  try {
    return new URL(urlStr).hostname.replace(/^www\./, '');
  } catch {
    return '';
  }
}

async function fetchWithTimeout(url: string, accept = 'application/json'): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS);
  try {
    return await fetch(url, {
      signal: controller.signal,
      headers: {
        'User-Agent': USER_AGENT,
        Accept: accept,
      },
    });
  } finally {
    clearTimeout(timer);
  }
}

async function fetchWikipediaSummary(
  query: string,
  wikiLang: 'fa' | 'en',
): Promise<{ title: string; summary: string; url: string; source: string } | null> {
  try {
    const openSearchUrl = `https://${wikiLang}.wikipedia.org/w/api.php?action=opensearch&search=${encodeURIComponent(
      query,
    )}&limit=3&namespace=0&format=json`;
    const osRes = await fetchWithTimeout(openSearchUrl);
    if (!osRes.ok) return null;
    const osData = (await osRes.json()) as [string, string[], string[], string[]];
    const titles = Array.isArray(osData?.[1]) ? osData[1] : [];
    const urls = Array.isArray(osData?.[3]) ? osData[3] : [];
    if (titles.length === 0) return null;

    const topTitle = titles[0];
    const summaryUrl = `https://${wikiLang}.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(
      topTitle,
    )}`;
    const sumRes = await fetchWithTimeout(summaryUrl);
    if (!sumRes.ok) {
      const safeFallback = sanitizeHttpUrl(urls[0]);
      if (safeFallback) {
        return {
          title: topTitle,
          summary: '',
          url: safeFallback,
          source: wikiLang === 'fa' ? 'ویکی‌پدیا فارسی' : 'Wikipedia',
        };
      }
      return null;
    }
    const sumData = (await sumRes.json()) as {
      title?: string;
      extract?: string;
      content_urls?: { desktop?: { page?: string } };
    };
    const extract = (sumData.extract || '').trim();
    const pageUrl = sanitizeHttpUrl(sumData.content_urls?.desktop?.page || urls[0]);
    if (!extract || !pageUrl) return null;
    return {
      title: sumData.title || topTitle,
      summary: extract.slice(0, 680),
      url: pageUrl,
      source: wikiLang === 'fa' ? 'ویکی‌پدیا فارسی' : 'Wikipedia',
    };
  } catch {
    return null;
  }
}

async function fetchDuckDuckGoInstant(query: string): Promise<{
  abstract: string | null;
  heading: string | null;
  source: string | null;
  url: string | null;
  related: SearchResultItem[];
}> {
  try {
    const ddgUrl = `https://api.duckduckgo.com/?q=${encodeURIComponent(
      query,
    )}&format=json&no_html=1&skip_disambig=1`;
    const res = await fetchWithTimeout(ddgUrl);
    if (!res.ok) {
      return { abstract: null, heading: null, source: null, url: null, related: [] };
    }
    const data = (await res.json()) as {
      AbstractText?: string;
      Answer?: string;
      Definition?: string;
      Heading?: string;
      AbstractSource?: string;
      AbstractURL?: string;
      RelatedTopics?: Array<{
        Text?: string;
        FirstURL?: string;
        Topics?: Array<{ Text?: string; FirstURL?: string }>;
      }>;
    };

    const abstract =
      (data.AbstractText || data.Answer || data.Definition || '').trim() || null;
    const related: SearchResultItem[] = [];
    const rawTopics = Array.isArray(data.RelatedTopics) ? data.RelatedTopics : [];
    for (const item of rawTopics) {
      if (related.length >= 5) break;
      if (item.Text && item.FirstURL) {
        const safeUrl = sanitizeHttpUrl(item.FirstURL);
        if (safeUrl) {
          const cleanText = decodeHtmlEntities(item.Text);
          related.push({
            title: cleanText.split(' - ')[0]?.slice(0, 90) || cleanText.slice(0, 90),
            snippet: cleanText.slice(0, 220),
            url: safeUrl,
            domain: extractDomain(safeUrl),
          });
        }
      } else if (Array.isArray(item.Topics)) {
        for (const sub of item.Topics) {
          if (related.length >= 5) break;
          if (sub.Text && sub.FirstURL) {
            const safeUrl = sanitizeHttpUrl(sub.FirstURL);
            if (safeUrl) {
              const cleanText = decodeHtmlEntities(sub.Text);
              related.push({
                title: cleanText.split(' - ')[0]?.slice(0, 90) || cleanText.slice(0, 90),
                snippet: cleanText.slice(0, 220),
                url: safeUrl,
                domain: extractDomain(safeUrl),
              });
            }
          }
        }
      }
    }

    return {
      abstract,
      heading: data.Heading || null,
      source: data.AbstractSource || null,
      url: sanitizeHttpUrl(data.AbstractURL),
      related,
    };
  } catch {
    return { abstract: null, heading: null, source: null, url: null, related: [] };
  }
}

async function fetchDuckDuckGoWeb(query: string): Promise<SearchResultItem[]> {
  try {
    const url = `https://html.duckduckgo.com/html/?q=${encodeURIComponent(query)}`;
    const res = await fetchWithTimeout(url, 'text/html');
    if (!res.ok) return [];
    const html = await res.text();

    const items: SearchResultItem[] = [];
    const linkRegex =
      /<a[^>]*class="[^"]*result__a[^"]*"[^>]*href="([^"]+)"[^>]*>([\s\S]*?)<\/a>/gi;
    const snippetRegex =
      /<a[^>]*class="[^"]*result__snippet[^"]*"[^>]*>([\s\S]*?)<\/a>|<div[^>]*class="[^"]*result__snippet[^"]*"[^>]*>([\s\S]*?)<\/div>/gi;

    const links: Array<{ url: string; title: string }> = [];
    let match: RegExpExecArray | null;
    while ((match = linkRegex.exec(html)) !== null && links.length < 6) {
      const safeUrl = sanitizeHttpUrl(match[1]);
      const title = decodeHtmlEntities(match[2]);
      if (safeUrl && title) {
        links.push({ url: safeUrl, title });
      }
    }

    const snippets: string[] = [];
    while ((match = snippetRegex.exec(html)) !== null && snippets.length < 6) {
      const rawSnippet = match[1] || match[2] || '';
      snippets.push(decodeHtmlEntities(rawSnippet));
    }

    for (let i = 0; i < links.length; i++) {
      items.push({
        title: links[i].title.slice(0, 120),
        snippet: (snippets[i] || '').slice(0, 240),
        url: links[i].url,
        domain: extractDomain(links[i].url),
      });
    }
    return items;
  } catch {
    return [];
  }
}

function weatherCodeToLabel(code: number): { fa: string; en: string } {
  const table: Record<number, { fa: string; en: string }> = {
    0: { fa: 'آسمان صاف', en: 'Clear sky' },
    1: { fa: 'عمدتاً صاف', en: 'Mainly clear' },
    2: { fa: 'نیمه‌ابری', en: 'Partly cloudy' },
    3: { fa: 'ابری', en: 'Overcast' },
    45: { fa: 'مه‌آلود', en: 'Fog' },
    48: { fa: 'مه یخ‌زده', en: 'Depositing rime fog' },
    51: { fa: 'نم‌نم باران خفیف', en: 'Light drizzle' },
    53: { fa: 'نم‌نم باران متوسط', en: 'Moderate drizzle' },
    55: { fa: 'نم‌نم باران شدید', en: 'Dense drizzle' },
    61: { fa: 'باران خفیف', en: 'Slight rain' },
    63: { fa: 'باران متوسط', en: 'Moderate rain' },
    65: { fa: 'باران شدید', en: 'Heavy rain' },
    71: { fa: 'برف خفیف', en: 'Slight snow' },
    73: { fa: 'برف متوسط', en: 'Moderate snow' },
    75: { fa: 'برف سنگین', en: 'Heavy snow' },
    80: { fa: 'رگبار خفیف', en: 'Rain showers' },
    81: { fa: 'رگبار متوسط', en: 'Moderate showers' },
    82: { fa: 'رگبار شدید', en: 'Violent showers' },
    95: { fa: 'طوفان و رعدوبرق', en: 'Thunderstorm' },
    96: { fa: 'رعدوبرق با تگرگ', en: 'Thunderstorm with hail' },
    99: { fa: 'طوفان شدید با تگرگ', en: 'Severe thunderstorm with hail' },
  };
  return table[code] || { fa: 'شرایط جوی متغیر', en: 'Variable conditions' };
}

function parseRssItems(xml: string, sourceName: string, maxItems = 6): NewsItem[] {
  const results: NewsItem[] = [];
  const itemRegex = /<item\b[^>]*>([\s\S]*?)<\/item>/gi;
  let match: RegExpExecArray | null;
  while ((match = itemRegex.exec(xml)) !== null && results.length < maxItems) {
    const block = match[1];
    const titleMatch = /<title[^>]*>([\s\S]*?)<\/title>/i.exec(block);
    const linkMatch = /<link[^>]*>([\s\S]*?)<\/link>/i.exec(block);
    const dateMatch = /<pubDate[^>]*>([\s\S]*?)<\/pubDate>/i.exec(block);

    const title = titleMatch ? decodeHtmlEntities(titleMatch[1]) : '';
    const url = linkMatch ? sanitizeHttpUrl(decodeHtmlEntities(linkMatch[1])) : null;
    const publishedAt = dateMatch ? decodeHtmlEntities(dateMatch[1]) : '';

    if (title && url) {
      results.push({
        title: title.slice(0, 160),
        url,
        source: sourceName,
        publishedAt,
      });
    }
  }
  return results;
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '64kb' }));

  // Health check
  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, app: 'MISA Local', mode: 'local-open-source', timestamp: new Date().toISOString() });
  });

  // Free zero-API-key Neural TTS (Persian Dilara/Farid & English Ava/Guy)
  app.post('/api/tts', async (req, res) => {
    const body = (req.body || {}) as {
      text?: unknown;
      lang?: unknown;
      gender?: unknown;
      rate?: unknown;
    };

    const rawText = typeof body.text === 'string' ? body.text.trim() : '';
    if (!rawText || rawText.length > 900) {
      res.status(400).json({ error: 'Text must be between 1 and 900 characters.' });
      return;
    }

    const hasPersian = /[\u0600-\u06FF]/.test(rawText);
    const lang: 'fa' | 'en' =
      body.lang === 'fa' || body.lang === 'en'
        ? hasPersian
          ? 'fa'
          : body.lang
        : hasPersian
          ? 'fa'
          : 'en';
    const gender: 'female' | 'male' = body.gender === 'male' ? 'male' : 'female';
    const voice = TTS_VOICE_ALLOWLIST[lang][gender];

    const numericRate =
      typeof body.rate === 'number' && Number.isFinite(body.rate)
        ? Math.min(1.45, Math.max(0.7, body.rate))
        : 1.0;
    const ratePct = Math.round((numericRate - 1) * 100);
    const rateStr = `${ratePct >= 0 ? '+' : ''}${ratePct}%`;

    const cleanText = normalizeSpeechForTts(rawText, lang);
    if (!cleanText) {
      res.status(400).json({ error: 'No speakable text provided.' });
      return;
    }

    const cacheKey = `${voice}|${rateStr}|${cleanText}`;
    const cached = ttsCache.get(cacheKey);
    if (cached) {
      res.setHeader('Content-Type', 'audio/mpeg');
      res.setHeader('Cache-Control', 'no-store');
      res.setHeader('X-Misa-Voice', voice);
      res.send(cached);
      return;
    }

    try {
      const audioBuffer = await synthesizeNeuralSpeech(cleanText, voice, rateStr, 6500);
      if (audioBuffer.length === 0) {
        res.status(503).json({ error: 'No audio returned by neural voice service.' });
        return;
      }

      setCachedAudio(cacheKey, audioBuffer);
      res.setHeader('Content-Type', 'audio/mpeg');
      res.setHeader('Cache-Control', 'no-store');
      res.setHeader('X-Misa-Voice', voice);
      res.send(audioBuffer);
    } catch {
      res.status(503).json({ error: 'Neural TTS temporarily unavailable; use offline browser voice.' });
    }
  });

  // Free zero-API-key live web search + Wikipedia summary
  app.get('/api/search', async (req, res) => {
    const rawQ = typeof req.query.q === 'string' ? req.query.q.trim() : '';
    const reqLang = req.query.lang === 'en' ? 'en' : 'fa';

    if (!rawQ || rawQ.length > 200) {
      res.status(400).json({ error: 'Invalid query parameter (1-200 characters required).' });
      return;
    }

    const hasPersian = /[\u0600-\u06FF]/.test(rawQ);
    const primaryWikiLang: 'fa' | 'en' = hasPersian ? 'fa' : reqLang;
    const secondaryWikiLang: 'fa' | 'en' = primaryWikiLang === 'fa' ? 'en' : 'fa';

    try {
      const [wikiPrimary, ddgInstant, ddgWeb] = await Promise.all([
        fetchWikipediaSummary(rawQ, primaryWikiLang),
        fetchDuckDuckGoInstant(rawQ),
        fetchDuckDuckGoWeb(rawQ),
      ]);

      let wiki = wikiPrimary;
      if (!wiki) {
        wiki = await fetchWikipediaSummary(rawQ, secondaryWikiLang);
      }

      const summary = wiki?.summary || ddgInstant.abstract || null;
      const summaryTitle = wiki?.title || ddgInstant.heading || null;
      const summarySource = wiki?.source || ddgInstant.source || null;
      const summaryUrl = wiki?.url || ddgInstant.url || null;

      // Merge deduplicated web results
      const seen = new Set<string>();
      const merged: SearchResultItem[] = [];
      for (const item of [...ddgWeb, ...ddgInstant.related]) {
        if (!seen.has(item.url) && merged.length < 6) {
          seen.add(item.url);
          merged.push(item);
        }
      }

      res.json({
        query: rawQ,
        summary,
        summaryTitle,
        summarySource,
        summaryUrl,
        results: merged,
        fetchedAt: new Date().toISOString(),
      });
    } catch {
      res.status(502).json({ error: 'Unable to reach free public search providers right now.' });
    }
  });

  // Free Open-Meteo live weather (zero API key)
  app.get('/api/weather', async (req, res) => {
    const rawCity = typeof req.query.city === 'string' ? req.query.city.trim() : '';
    const reqLang = req.query.lang === 'en' ? 'en' : 'fa';

    if (!rawCity || rawCity.length > 100) {
      res.status(400).json({ error: 'Invalid city name.' });
      return;
    }

    try {
      const geoUrl = `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(
        rawCity,
      )}&count=1&language=${reqLang}&format=json`;
      const geoRes = await fetchWithTimeout(geoUrl);
      if (!geoRes.ok) {
        res.status(502).json({ error: 'Geocoding service unavailable.' });
        return;
      }
      const geoData = (await geoRes.json()) as {
        results?: Array<{
          name: string;
          country?: string;
          admin1?: string;
          latitude: number;
          longitude: number;
          timezone?: string;
        }>;
      };

      const place = geoData.results?.[0];
      if (!place) {
        res.status(404).json({ error: 'City not found.' });
        return;
      }

      const forecastUrl = `https://api.open-meteo.com/v1/forecast?latitude=${place.latitude}&longitude=${place.longitude}&current=temperature_2m,relative_humidity_2m,apparent_temperature,weather_code,wind_speed_10m,is_day&daily=weather_code,temperature_2m_max,temperature_2m_min&timezone=auto&forecast_days=3`;
      const fRes = await fetchWithTimeout(forecastUrl);
      if (!fRes.ok) {
        res.status(502).json({ error: 'Forecast service unavailable.' });
        return;
      }

      const forecast = (await fRes.json()) as {
        current?: {
          temperature_2m: number;
          relative_humidity_2m: number;
          apparent_temperature: number;
          weather_code: number;
          wind_speed_10m: number;
          is_day: number;
        };
        daily?: {
          time: string[];
          weather_code: number[];
          temperature_2m_max: number[];
          temperature_2m_min: number[];
        };
      };

      const current = forecast.current;
      if (!current) {
        res.status(502).json({ error: 'Weather data unavailable.' });
        return;
      }

      const condition = weatherCodeToLabel(current.weather_code);
      const daily = (forecast.daily?.time || []).map((date, idx) => ({
        date,
        maxC: Math.round(forecast.daily?.temperature_2m_max[idx] ?? 0),
        minC: Math.round(forecast.daily?.temperature_2m_min[idx] ?? 0),
        condition: weatherCodeToLabel(forecast.daily?.weather_code[idx] ?? 0),
      }));

      res.json({
        city: place.name,
        region: [place.admin1, place.country].filter(Boolean).join(', '),
        temperatureC: Math.round(current.temperature_2m),
        feelsLikeC: Math.round(current.apparent_temperature),
        humidity: Math.round(current.relative_humidity_2m),
        windKmh: Math.round(current.wind_speed_10m),
        isDay: current.is_day === 1,
        condition,
        daily,
        fetchedAt: new Date().toISOString(),
      });
    } catch {
      res.status(502).json({ error: 'Unable to fetch live weather.' });
    }
  });

  // Free public RSS headlines (allowlisted open feeds only)
  app.get('/api/news', async (req, res) => {
    const reqLang = req.query.lang === 'en' ? 'en' : 'fa';

    const feedCandidates =
      reqLang === 'fa'
        ? [
            { url: 'https://feeds.bbci.co.uk/persian/rss.xml', name: 'BBC Persian' },
            { url: 'https://feeds.bbci.co.uk/news/technology/rss.xml', name: 'BBC Technology' },
          ]
        : [
            { url: 'https://feeds.bbci.co.uk/news/technology/rss.xml', name: 'BBC Technology' },
            { url: 'https://hnrss.org/frontpage?count=6', name: 'Hacker News' },
          ];

    try {
      const items: NewsItem[] = [];
      for (const feed of feedCandidates) {
        if (items.length >= 6) break;
        try {
          const r = await fetchWithTimeout(feed.url, 'application/rss+xml, application/xml, text/xml');
          if (!r.ok) continue;
          const xml = await r.text();
          const parsed = parseRssItems(xml, feed.name, 6 - items.length);
          items.push(...parsed);
        } catch {
          // Try next allowlisted feed
        }
      }

      res.json({
        lang: reqLang,
        items,
        fetchedAt: new Date().toISOString(),
      });
    } catch {
      res.status(502).json({ error: 'Unable to fetch public news feeds.' });
    }
  });

  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`MISA Local server running on http://localhost:${PORT}`);
  });
}

startServer();
