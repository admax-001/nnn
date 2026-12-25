import { useMemo, useState } from 'react';
import { Bell, CheckCircle2, Clock } from 'lucide-react';
import type { HotEvent } from '@/types/event';
import { formatShortTime } from '@/utils/date';

interface NotificationsPageProps {
  events: HotEvent[];
  follows: string[];
  onOpenEvent: (id: string) => void;
}

export function NotificationsPage({ events, follows, onOpenEvent }: NotificationsPageProps) {
  const [scope, setScope] = useState<'followed' | 'all'>('followed');

  const feed = useMemo(() => {
    const source =
      scope === 'followed' ? events.filter(e => follows.includes(e.id)) : events;
    const rows: Array<{
      id: string;
      eventId: string;
      eventTitle: string;
      headline: string;
      publisher: string;
      updatedAt: string;
      verified: boolean;
      relation: string;
      isMock: boolean;
    }> = [];

    for (const evt of source) {
      for (const up of evt.updates) {
        rows.push({
          id: `${evt.id}-${up.id}`,
          eventId: evt.id,
          eventTitle: evt.title,
          headline: up.headline,
          publisher: up.publisher,
          updatedAt: up.updatedAt,
          verified: up.verified,
          relation: up.relationToPrevious,
          isMock: evt.isMock,
        });
      }
    }
    return rows.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  }, [events, follows, scope]);

  return (
    <div className="mx-auto max-w-3xl px-3 pb-24 pt-5 sm:px-5 md:pb-14">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <Bell className="h-5 w-5 text-[#F52F4F]" />
          <h1 className="font-display text-[22px] font-bold text-[#303030]">事件动态</h1>
        </div>

        <div className="inline-flex rounded-full bg-[#F4F4F5] p-1 text-[12.5px]">
          <button
            type="button"
            onClick={() => setScope('followed')}
            className={`rounded-full px-3.5 py-1.5 font-medium transition-colors ${
              scope === 'followed' ? 'bg-white text-[#303030] shadow-sm' : 'text-[#777777]'
            }`}
          >
            我关注的（{follows.length}）
          </button>
          <button
            type="button"
            onClick={() => setScope('all')}
            className={`rounded-full px-3.5 py-1.5 font-medium transition-colors ${
              scope === 'all' ? 'bg-white text-[#303030] shadow-sm' : 'text-[#777777]'
            }`}
          >
            全部更新
          </button>
        </div>
      </div>

      {feed.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-[#E5E5E5] bg-[#FAFAFA] px-5 py-14 text-center">
          <p className="text-[14px] text-[#666666]">
            {scope === 'followed'
              ? '你暂未关注任何事件。点击卡片上的小铃铛即可追踪最新进展。'
              : '暂无新的动态记录。'}
          </p>
          {scope === 'followed' && (
            <button
              type="button"
              onClick={() => setScope('all')}
              className="mt-4 inline-flex h-9 items-center rounded-full bg-[#F52F4F] px-4 text-[13px] font-medium text-white"
            >
              先看全部动态
            </button>
          )}
        </div>
      ) : (
        <div className="space-y-2.5">
          {feed.map(item => (
            <button
              key={item.id}
              type="button"
              onClick={() => onOpenEvent(item.eventId)}
              className="block w-full rounded-2xl border border-[#F0F0F0] bg-white p-4 text-left transition-shadow hover:peanut-shadow-card"
            >
              <div className="flex flex-wrap items-center justify-between gap-2 text-[11.5px] text-[#888888]">
                <span className="inline-flex items-center gap-1 tabular-nums">
                  <Clock className="h-3.5 w-3.5" />
                  {formatShortTime(item.updatedAt)}
                </span>
                <span
                  className={`inline-flex items-center gap-1 rounded-md px-2 py-0.5 font-semibold ${
                    item.verified
                      ? 'bg-[#EEF8F2] text-[#1E7A50]'
                      : 'bg-[#F3F4F6] text-[#666B73]'
                  }`}
                >
                  {item.verified && <CheckCircle2 className="h-3 w-3" />}
                  {item.verified ? '已核实进展' : '待交叉核实'}
                </span>
              </div>
              <p className="mt-2 font-display text-[14.5px] font-semibold text-[#303030]">
                {item.headline}
              </p>
              <p className="mt-1 line-clamp-1 text-[12.5px] text-[#666666]">
                事件：{item.eventTitle}
              </p>
              <p className="mt-1.5 text-[11.5px] text-[#888888]">
                {item.publisher} · {item.relation}
                {item.isMock ? ' · 示例数据' : ''}
              </p>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
