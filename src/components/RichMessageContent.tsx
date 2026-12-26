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
    <div className="space-y-3">
      <p className="text-[15px] leading-relaxed text-[#F4F5F7] whitespace-pre-wrap">
        {message.text}
      </p>

      {/* Scientific Calculation / Unit Conversion Result */}
      {message.calcData && (
        <div className="pt-2.5 border-t border-white/[0.08] flex items-baseline justify-between gap-4">
          <span className="text-xs font-mono text-[#8E94A3] truncate" dir="ltr">
            {message.calcData.expression}
          </span>
          <span
            className="text-lg font-mono font-medium text-[#4F7CFF] tabular-nums shrink-0"
            dir="ltr"
          >
            {message.calcData.result}
          </span>
        </div>
      )}

      {/* Live Weather Card */}
      {message.weatherData && (
        <div className="pt-3 border-t border-white/[0.08] space-y-3">
          <div className="flex items-center justify-between gap-4">
            <div>
              <div className="text-sm font-semibold text-[#F4F5F7]">
                {message.weatherData.city}
              </div>
              <div className="text-xs text-[#8E94A3]">
                {message.weatherData.region}
                {' · '}
                {language === 'fa'
                  ? message.weatherData.condition.fa
                  : message.weatherData.condition.en}
              </div>
            </div>
            <div className="flex items-center gap-2 text-2xl font-mono font-semibold text-[#F4F5F7] tabular-nums" dir="ltr">
              <Cloud className="w-5 h-5 text-[#4F7CFF]" aria-hidden="true" />
              <span>{message.weatherData.temperatureC}°C</span>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-[#8E94A3] tabular-nums">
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
            <div className="grid grid-cols-3 gap-2 pt-2 border-t border-white/[0.06]">
              {message.weatherData.daily.map((day) => (
                <div
                  key={day.date}
                  className="bg-[#171A21] rounded-lg px-2.5 py-2 text-xs"
                >
                  <div className="text-[#8E94A3] font-mono tabular-nums">
                    {day.date.slice(5)}
                  </div>
                  <div className="text-[#F4F5F7] font-mono tabular-nums mt-0.5" dir="ltr">
                    {day.maxC}° / {day.minC}°
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Live Web Search Sources */}
      {message.searchData &&
        (message.searchData.summaryUrl ||
          message.searchData.results.length > 0) && (
          <div className="pt-2.5 border-t border-white/[0.08] space-y-2">
            <div className="flex items-center justify-between text-xs text-[#8E94A3]">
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
              <div className="space-y-1.5">
                {message.searchData.results
                  .slice(0, compact ? 3 : 5)
                  .map((item) => (
                    <a
                      key={item.url}
                      href={item.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="block rounded-lg px-2.5 py-2 bg-[#171A21]/90 hover:bg-[#1E222C] border border-white/[0.06] transition-colors group"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-medium text-[#F4F5F7] group-hover:text-[#4F7CFF] transition-colors truncate">
                          {item.title}
                        </span>
                        <span className="text-[11px] font-mono text-[#8E94A3] shrink-0">
                          {item.domain}
                        </span>
                      </div>
                      {!compact && item.snippet && (
                        <p className="text-xs text-[#8E94A3] mt-1 line-clamp-2">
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
        <div className="pt-2.5 border-t border-white/[0.08] space-y-1.5">
          {message.newsData.slice(0, compact ? 4 : 6).map((item) => (
            <a
              key={item.url}
              href={item.url}
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center justify-between gap-3 rounded-lg px-2.5 py-2 bg-[#171A21]/90 hover:bg-[#1E222C] border border-white/[0.06] transition-colors group"
            >
              <span className="text-xs text-[#F4F5F7] group-hover:text-[#8B5CF6] transition-colors line-clamp-1">
                {item.title}
              </span>
              <span className="text-[11px] text-[#8E94A3] whitespace-nowrap shrink-0">
                {item.source}
              </span>
            </a>
          ))}
        </div>
      )}
    </div>
  );
}
