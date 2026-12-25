import { useMemo } from 'react';
import { Flame } from 'lucide-react';
import type { HotEvent } from '@/types/event';
import { getEventStatusMeta } from '@/services/verificationService';
import { formatShortTime } from '@/utils/date';

interface TrendingPageProps {
  events: HotEvent[];
  onOpenEvent: (id: string) => void;
}

export function TrendingPage({ events, onOpenEvent }: TrendingPageProps) {
  const ranked = useMemo(
    () => [...events].sort((a, b) => b.heatScore - a.heatScore),
    [events]
  );

  return (
    <div className="mx-auto max-w-4xl px-3 pb-24 pt-5 sm:px-5 md:pb-14">
      <div className="mb-5 flex flex-wrap items-end justify-between gap-2">
        <div>
          <div className="flex items-center gap-2">
            <Flame className="h-5 w-5 text-[#F52F4F]" />
            <h1 className="font-display text-[22px] font-bold text-[#303030] sm:text-[26px]">
              热点排行榜
            </h1>
          </div>
          <p className="mt-1 text-[13.5px] text-[#777777]">
            热度仅代表讨论传播速度，不代表真实性。榜单同步列出当前证据状态与信息完整度。
          </p>
        </div>
      </div>

      <div className="divide-y divide-[#F3F3F3] overflow-hidden rounded-2xl border border-[#F0F0F0] bg-white peanut-shadow-soft">
        {ranked.map((evt, idx) => {
          const sm = getEventStatusMeta(evt.status);
          return (
            <button
              key={evt.id}
              type="button"
              onClick={() => onOpenEvent(evt.id)}
              className="flex w-full items-start gap-3.5 px-4 py-3.5 text-left transition-colors hover:bg-[#FAFAFA]"
            >
              <span
                className={`mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg font-display text-[14px] font-bold tabular-nums ${
                  idx < 3
                    ? 'bg-[#F52F4F] text-white'
                    : 'bg-[#F4F4F5] text-[#666666]'
                }`}
              >
                {idx + 1}
              </span>

              <div className="min-w-0 flex-1">
                <p className="font-display text-[14.5px] font-semibold leading-[1.4] text-[#303030] sm:text-[15px]">
                  {evt.title}
                </p>
                <p className="mt-1 line-clamp-1 text-[12.5px] text-[#888888]">{evt.summary}</p>
                <div className="mt-2 flex flex-wrap items-center gap-2 text-[11.5px] text-[#888888] tabular-nums">
                  <span
                    className="rounded-md px-2 py-0.5 font-semibold"
                    style={{ color: sm.fg, backgroundColor: sm.bg }}
                  >
                    {sm.label}
                  </span>
                  <span>热度 {evt.heatScore}</span>
                  <span>·</span>
                  <span>完整度 {evt.completeness}%</span>
                  <span>·</span>
                  <span>{formatShortTime(evt.updatedAt)}</span>
                  {evt.isMock && (
                    <span className="rounded bg-[#F4F4F5] px-1.5 py-0.5 text-[10.5px] text-[#777777]">
                      示例
                    </span>
                  )}
                </div>
              </div>

              <img
                src={evt.cover}
                alt=""
                referrerPolicy="no-referrer"
                className="hidden h-16 w-24 shrink-0 rounded-xl object-cover bg-[#F4F4F5] sm:block"
              />
            </button>
          );
        })}
      </div>
    </div>
  );
}
