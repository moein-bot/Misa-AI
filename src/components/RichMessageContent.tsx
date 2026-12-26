import { ArrowUpRight, Cloud, Droplets, Wind } from 'lucide-react';
import type { ChatMessage, Language } from '../types/jarvis';
import { COPY } from '../lib/i18n';

interface RichMessageContentProps {
  message: ChatMessage;
  language: Language;
  compact?: boolean;
}

export function RichMessageContent({
  message,
  language,
  compact = false,
}: RichMessageContentProps) {
  const t = COPY[language];

  return (
    <div className="space-y-4">
      <p className="text-[15px] leading-[1.75] text-[#F5F6FA]/95 font-normal whitespace-pre-wrap">
        {message.text}
      </p>

      {/* Scientific Calculation / Unit Conversion */}
      {message.calcData && (
        <div className="pt-3 border-t border-white/[0.07] flex items-baseline justify-between gap-4">
          <span className="text-xs font-mono text-[#848B9C] truncate" dir="ltr">
            {message.calcData.expression}
          </span>
          <span
            className="text-xl font-mono font-medium text-[#4F7CFF] tabular-nums shrink-0"
            dir="ltr"
          >
            {message.calcData.result}
          </span>
        </div>
      )}

      {/* Live Weather */}
      {message.weatherData && (
        <div className="pt-3.5 border-t border-white/[0.07] space-y-3">
          <div className="flex items-end justify-between gap-4">
            <div>
              <div className="text-sm font-medium text-[#F5F6FA]">
                {message.weatherData.city}
              </div>
              <div className="text-xs text-[#848B9C] mt-0.5">
                {message.weatherData.region}
                {' · '}
                {language === 'fa'
                  ? message.weatherData.condition.fa
                  : message.weatherData.condition.en}
              </div>
            </div>
            <div
              className="flex items-center gap-2 text-3xl font-mono font-light text-[#F5F6FA] tabular-nums"
              dir="ltr"
            >
              <Cloud className="w-5 h-5 text-[#4F7CFF]" aria-hidden="true" />
              <span>{message.weatherData.temperatureC}°</span>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-[#848B9C] tabular-nums">
            <span>
              {t.weatherFeelsLike}: {message.weatherData.feelsLikeC}°C
            </span>
            <span aria-hidden="true">·</span>
            <span className="inline-flex items-center gap-1">
              <Droplets className="w-3.5 h-3.5 text-[#4F7CFF]" aria-hidden="true" />
              {t.weatherHumidity}: {message.weatherData.humidity}%
            </span>
            <span aria-hidden="true">·</span>
            <span className="inline-flex items-center gap-1">
              <Wind className="w-3.5 h-3.5 text-[#8B5CF6]" aria-hidden="true" />
              {t.weatherWind}: {message.weatherData.windKmh} km/h
            </span>
          </div>

          {!compact && message.weatherData.daily.length > 0 && (
            <div className="grid grid-cols-3 gap-4 pt-3 border-t border-white/[0.06]">
              {message.weatherData.daily.map((day) => (
                <div key={day.date} className="space-y-0.5">
                  <div className="text-[11px] text-[#848B9C] font-mono tabular-nums">
                    {day.date.slice(5)}
                  </div>
                  <div
                    className="text-xs text-[#F5F6FA] font-mono tabular-nums"
                    dir="ltr"
                  >
                    {day.maxC}° / {day.minC}°
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Live Web Search Sources (Hairline Editorial Rows) */}
      {message.searchData &&
        (message.searchData.summaryUrl ||
          message.searchData.results.length > 0) && (
          <div className="pt-3 border-t border-white/[0.07] space-y-2.5">
            <div className="flex items-center justify-between text-[11px] text-[#848B9C]">
              <span>
                {t.sources}
                {message.searchData.summarySource
                  ? ` · ${message.searchData.summarySource}`
                  : ''}
              </span>
              {message.searchData.summaryUrl && (
                <a
                  href={message.searchData.summaryUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 text-[#8B5CF6] hover:text-[#A78BFA] transition-colors whitespace-nowrap"
                >
                  <span>{message.searchData.summaryTitle || 'Reference'}</span>
                  <ArrowUpRight className="w-3.5 h-3.5" aria-hidden="true" />
                </a>
              )}
            </div>

            {message.searchData.results.length > 0 && (
              <div className="divide-y divide-white/[0.06]">
                {message.searchData.results
                  .slice(0, compact ? 3 : 5)
                  .map((item) => (
                    <a
                      key={item.url}
                      href={item.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="block py-2 first:pt-0.5 last:pb-0 group"
                    >
                      <div className="flex items-center justify-between gap-3">
                        <span className="text-xs text-[#F5F6FA]/90 group-hover:text-[#4F7CFF] transition-colors truncate">
                          {item.title}
                        </span>
                        <span className="text-[11px] font-mono text-[#848B9C] shrink-0">
                          {item.domain}
                        </span>
                      </div>
                      {!compact && item.snippet && (
                        <p className="text-xs text-[#848B9C] mt-1 line-clamp-2 leading-relaxed">
                          {item.snippet}
                        </p>
                      )}
                    </a>
                  ))}
              </div>
            )}
          </div>
        )}

      {/* Live News Headlines */}
      {message.newsData && message.newsData.length > 0 && (
        <div className="pt-3 border-t border-white/[0.07] divide-y divide-white/[0.06]">
          {message.newsData.slice(0, compact ? 4 : 6).map((item) => (
            <a
              key={item.url}
              href={item.url}
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center justify-between gap-3 py-2 first:pt-0.5 last:pb-0 group"
            >
              <span className="text-xs text-[#F5F6FA]/90 group-hover:text-[#8B5CF6] transition-colors line-clamp-1">
                {item.title}
              </span>
              <span className="text-[11px] text-[#848B9C] whitespace-nowrap shrink-0">
                {item.source}
              </span>
            </a>
          ))}
        </div>
      )}
    </div>
  );
}
