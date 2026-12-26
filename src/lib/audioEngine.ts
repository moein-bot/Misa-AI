import type { Language, VoiceGender } from '../types/jarvis';

// Procedural Web Audio sound cues + Free Neural TTS (/api/tts) with real-time AnalyserNode + Offline SpeechSynthesis fallback

let sharedAudioCtx: AudioContext | null = null;
let activeAudioEl: HTMLAudioElement | null = null;
let activeAudioUrl: string | null = null;
let activeAbort: AbortController | null = null;
let activeAnalyserRaf = 0;

function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const Ctx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext })
      .webkitAudioContext;
  if (!Ctx) return null;
  if (!sharedAudioCtx) {
    sharedAudioCtx = new Ctx();
  }
  if (sharedAudioCtx.state === 'suspended') {
    sharedAudioCtx.resume().catch(() => {});
  }
  return sharedAudioCtx;
}

export function playToneCue(
  kind: 'listen' | 'confirm' | 'alarm',
  enabled: boolean,
): void {
  if (!enabled) return;
  const ctx = getAudioContext();
  if (!ctx) return;

  const now = ctx.currentTime;

  if (kind === 'listen') {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(440, now);
    osc.frequency.exponentialRampToValueAtTime(660, now + 0.11);
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.045, now + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.16);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.17);
  } else if (kind === 'confirm') {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(587, now);
    osc.frequency.exponentialRampToValueAtTime(784, now + 0.09);
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.035, now + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.13);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.14);
  } else if (kind === 'alarm') {
    [0, 0.22, 0.44].forEach((offset) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(784, now + offset);
      osc.frequency.setValueAtTime(1046, now + offset + 0.08);
      gain.gain.setValueAtTime(0.001, now + offset);
      gain.gain.linearRampToValueAtTime(0.07, now + offset + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + offset + 0.18);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + offset);
      osc.stop(now + offset + 0.19);
    });
  }
}

export function normalizeFallbackSpeech(raw: string, lang: Language): string {
  let clean = raw
    .replace(/https?:\/\/\S+/gi, ' ')
    .replace(/[*_`~#|•·«»]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

  if (lang === 'fa') {
    clean = clean
      .replace(/ي/g, 'ی')
      .replace(/ك/g, 'ک')
      .replace(/°C/gi, ' درجه سانتی‌گراد ')
      .replace(/km\/h/gi, ' کیلومتر بر ساعت ')
      .replace(/%/g, ' درصد ')
      .replace(/\bMISA\b/gi, 'میسا');
  }
  return clean.slice(0, 420);
}

export function stopSpeaking(): void {
  if (activeAbort) {
    activeAbort.abort();
    activeAbort = null;
  }
  if (activeAnalyserRaf) {
    cancelAnimationFrame(activeAnalyserRaf);
    activeAnalyserRaf = 0;
  }
  if (activeAudioEl) {
    try {
      activeAudioEl.pause();
      activeAudioEl.src = '';
    } catch {
      // Ignore
    }
    activeAudioEl = null;
  }
  if (activeAudioUrl) {
    URL.revokeObjectURL(activeAudioUrl);
    activeAudioUrl = null;
  }
  if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
    try {
      window.speechSynthesis.cancel();
    } catch {
      // Ignore
    }
  }
}

function speakBrowserFallback(
  text: string,
  lang: Language,
  gender: VoiceGender,
  rate: number,
  onStart?: () => void,
  onEnd?: () => void,
): void {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
    onEnd?.();
    return;
  }

  try {
    window.speechSynthesis.cancel();
    const clean = normalizeFallbackSpeech(text, lang);
    if (!clean) {
      onEnd?.();
      return;
    }

    const utterance = new SpeechSynthesisUtterance(clean);
    const hasPersian = /[\u0600-\u06FF]/.test(clean);
    const targetLang = hasPersian ? 'fa-IR' : lang === 'fa' ? 'fa-IR' : 'en-US';
    utterance.lang = targetLang;
    utterance.rate = Math.min(1.45, Math.max(0.75, rate));
    utterance.pitch = gender === 'male' ? 0.88 : 1.06;

    const voices = window.speechSynthesis.getVoices();
    const prefix = targetLang.slice(0, 2);
    const langMatches = voices.filter((v) =>
      v.lang.toLowerCase().startsWith(prefix),
    );
    if (langMatches.length > 0) {
      const genderHint =
        gender === 'male'
          ? /farid|male|andrew|guy|david|daniel|alex|mark/i
          : /dilara|female|ava|aria|samantha|zira|jenny|sara/i;
      const preferred =
        langMatches.find((v) => genderHint.test(v.name)) || langMatches[0];
      utterance.voice = preferred;
    }

    utterance.onstart = () => onStart?.();
    utterance.onend = () => onEnd?.();
    utterance.onerror = () => onEnd?.();

    window.speechSynthesis.speak(utterance);
  } catch {
    onEnd?.();
  }
}

export interface SpeakOptions {
  text: string;
  lang: Language;
  gender: VoiceGender;
  rate: number;
  enabled: boolean;
  onStart?: () => void;
  onEnd?: () => void;
  onAudioLevel?: (level: number, bands: number[]) => void;
}

export async function speakText(options: SpeakOptions): Promise<void> {
  const { text, lang, gender, rate, enabled, onStart, onEnd, onAudioLevel } =
    options;

  stopSpeaking();

  if (!enabled || !text.trim()) {
    onAudioLevel?.(0, []);
    onEnd?.();
    return;
  }

  const controller = new AbortController();
  activeAbort = controller;
  let timedOut = false;
  const fetchTimer = window.setTimeout(() => {
    timedOut = true;
    controller.abort();
  }, 7500);

  try {
    const response = await fetch('/api/tts', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      signal: controller.signal,
      body: JSON.stringify({
        text: text.slice(0, 580),
        lang,
        gender,
        rate,
      }),
    });
    window.clearTimeout(fetchTimer);

    if (controller.signal.aborted && !timedOut) return;

    if (!response.ok) {
      throw new Error('Neural TTS unavailable');
    }

    const blob = await response.blob();
    if (controller.signal.aborted && !timedOut) return;

    const url = URL.createObjectURL(blob);
    activeAudioUrl = url;

    const audio = new Audio(url);
    audio.crossOrigin = 'anonymous';
    activeAudioEl = audio;

    // Wire real-time Web Audio AnalyserNode so 3D liquid orb & equalizer pulse to exact speech!
    let analyser: AnalyserNode | null = null;
    let freqData: Uint8Array<ArrayBuffer> | null = null;
    try {
      const ctx = getAudioContext();
      if (ctx) {
        const src = ctx.createMediaElementSource(audio);
        analyser = ctx.createAnalyser();
        analyser.fftSize = 64;
        analyser.smoothingTimeConstant = 0.72;
        src.connect(analyser);
        analyser.connect(ctx.destination);
        freqData = new Uint8Array(analyser.frequencyBinCount);
      }
    } catch {
      analyser = null;
    }

    const cleanup = () => {
      if (activeAnalyserRaf) {
        cancelAnimationFrame(activeAnalyserRaf);
        activeAnalyserRaf = 0;
      }
      onAudioLevel?.(0, []);
      if (activeAudioUrl === url) {
        URL.revokeObjectURL(url);
        activeAudioUrl = null;
      }
      if (activeAudioEl === audio) {
        activeAudioEl = null;
      }
    };

    const pumpMeter = () => {
      if (!analyser || !freqData || audio.paused || audio.ended) return;
      analyser.getByteFrequencyData(freqData);
      let sum = 0;
      const bands: number[] = [];
      const count = Math.min(24, freqData.length);
      for (let i = 0; i < count; i++) {
        const norm = freqData[i] / 255;
        sum += norm;
        bands.push(norm);
      }
      const level = Math.min(1, (sum / Math.max(1, count)) * 1.65);
      onAudioLevel?.(level, bands);
      activeAnalyserRaf = requestAnimationFrame(pumpMeter);
    };

    audio.onplay = () => {
      onStart?.();
      if (analyser) {
        activeAnalyserRaf = requestAnimationFrame(pumpMeter);
      }
    };

    audio.onended = () => {
      cleanup();
      onEnd?.();
    };

    audio.onerror = () => {
      cleanup();
      speakBrowserFallback(text, lang, gender, rate, onStart, onEnd);
    };

    await audio.play();
  } catch (err) {
    window.clearTimeout(fetchTimer);
    if (!timedOut && (controller.signal.aborted || (err instanceof DOMException && err.name === 'AbortError'))) {
      return;
    }
    speakBrowserFallback(text, lang, gender, rate, onStart, onEnd);
  }
}

export interface SpeechRecognitionHandle {
  stop: () => void;
}

interface BrowserSpeechRecognition {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  maxAlternatives: number;
  onresult:
    | ((event: {
        results: ArrayLike<{ isFinal: boolean; 0: { transcript: string } }>;
      }) => void)
    | null;
  onerror: ((event: { error: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}

export function isSpeechRecognitionSupported(): boolean {
  if (typeof window === 'undefined') return false;
  const w = window as unknown as {
    SpeechRecognition?: new () => BrowserSpeechRecognition;
    webkitSpeechRecognition?: new () => BrowserSpeechRecognition;
  };
  return Boolean(w.SpeechRecognition || w.webkitSpeechRecognition);
}

export function startVoiceRecognition(
  lang: Language,
  callbacks: {
    onInterim: (transcript: string) => void;
    onFinal: (transcript: string) => void;
    onError: (code: string) => void;
    onEnd: () => void;
  },
): SpeechRecognitionHandle | null {
  if (typeof window === 'undefined') return null;
  const w = window as unknown as {
    SpeechRecognition?: new () => BrowserSpeechRecognition;
    webkitSpeechRecognition?: new () => BrowserSpeechRecognition;
  };
  const Ctor = w.SpeechRecognition || w.webkitSpeechRecognition;
  if (!Ctor) return null;

  const rec = new Ctor();
  rec.lang = lang === 'fa' ? 'fa-IR' : 'en-US';
  rec.continuous = false;
  rec.interimResults = true;
  rec.maxAlternatives = 1;

  rec.onresult = (event) => {
    let interim = '';
    let finalText = '';
    for (let i = 0; i < event.results.length; i++) {
      const res = event.results[i];
      if (res.isFinal) {
        finalText += res[0].transcript;
      } else {
        interim += res[0].transcript;
      }
    }
    if (finalText.trim()) {
      callbacks.onFinal(finalText.trim());
    } else if (interim.trim()) {
      callbacks.onInterim(interim.trim());
    }
  };

  rec.onerror = (e) => {
    callbacks.onError(e.error || 'unknown');
  };

  rec.onend = () => {
    callbacks.onEnd();
  };

  try {
    rec.start();
  } catch {
    callbacks.onError('start_failed');
    return null;
  }

  return {
    stop: () => {
      try {
        rec.stop();
      } catch {
        // Ignore
      }
    },
  };
}

export interface MicMeterHandle {
  stop: () => void;
}

export async function startMicEnergyMeter(
  onLevel: (level: number, bands: number[]) => void,
): Promise<MicMeterHandle | null> {
  if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia) {
    return null;
  }
  try {
    const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    const ctx = getAudioContext();
    if (!ctx) {
      stream.getTracks().forEach((t) => t.stop());
      return null;
    }
    const source = ctx.createMediaStreamSource(stream);
    const analyser = ctx.createAnalyser();
    analyser.fftSize = 64;
    analyser.smoothingTimeConstant = 0.72;
    source.connect(analyser);

    const freq = new Uint8Array(analyser.frequencyBinCount);
    let active = true;
    let rafId = 0;

    const sample = () => {
      if (!active) return;
      analyser.getByteFrequencyData(freq);
      let sum = 0;
      const bands: number[] = [];
      const count = Math.min(24, freq.length);
      for (let i = 0; i < count; i++) {
        const norm = freq[i] / 255;
        sum += norm;
        bands.push(norm);
      }
      onLevel(Math.min(1, (sum / Math.max(1, count)) * 1.9), bands);
      rafId = requestAnimationFrame(sample);
    };
    rafId = requestAnimationFrame(sample);

    return {
      stop: () => {
        active = false;
        cancelAnimationFrame(rafId);
        source.disconnect();
        stream.getTracks().forEach((t) => t.stop());
        onLevel(0, []);
      },
    };
  } catch {
    return null;
  }
}
