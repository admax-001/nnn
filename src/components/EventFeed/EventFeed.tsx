import { useEffect, useMemo, useState } from 'react';
import type { HotEvent } from '@/types/event';
import { EventCard } from '@/components/EventCard/EventCard';
import { FeedSkeleton } from '@/components/LoadingState/LoadingState';

interface EventFeedProps {
  events: HotEvent[];
  loading: boolean;
  follows: string[];
  bookmarks: string[];
  extraCommentCounts: Record<string, number>;
  emptyMessage?: string;
  onOpen: (id: string) => void;
  onToggleFollow: (id: string) => void;
  onToggleBookmark: (id: string) => void;
  onShare: (event: HotEvent) => void;
  onToast: (msg: string) => void;
  onResetFilter?: () => void;
}

function useColumnCount() {
  const [cols, setCols] = useState(() => {
    if (typeof window === 'undefined') return 2;
    if (window.innerWidth >= 1080) return 4;
    if (window.innerWidth >= 720) return 3;
    return 2;
  });

  useEffect(() => {
    const onResize = () => {
      if (window.innerWidth >= 1080) setCols(4);
      else if (window.innerWidth >= 720) setCols(3);
      else setCols(2);
    };
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  return cols;
}

export function EventFeed({
  events,
  loading,
  follows,
  bookmarks,
  extraCommentCounts,
  emptyMessage = '暂未找到符合条件的事件，换个关键词或分类试试。',
  onOpen,
  onToggleFollow,
  onToggleBookmark,
  onShare,
  onToast,
  onResetFilter,
}: EventFeedProps) {
  const colCount = useColumnCount();

  const columns = useMemo(() => {
    const buckets: Array<Array<{ event: HotEvent; index: number }>> = Array.from(
      { length: colCount },
      () => []
    );
    events.forEach((event, index) => {
      buckets[index % colCount].push({ event, index });
    });
    return buckets;
  }, [events, colCount]);

  if (loading) {
    return <FeedSkeleton />;
  }

  if (events.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-[#E4E4E4] bg-[#FAFAFA] px-6 py-16 text-center">
        <p className="text-[14px] text-[#666666]">{emptyMessage}</p>
        {onResetFilter && (
          <button
            type="button"
            onClick={onResetFilter}
            className="mt-4 inline-flex h-10 items-center rounded-full bg-[#F52F4F] px-5 text-[13.5px] font-medium text-white transition-colors hover:bg-[#DE2342]"
          >
            恢复查看全部事件
          </button>
        )}
      </div>
    );
  }

  return (
    <div
      className="grid items-start gap-2.5 sm:gap-3.5 md:gap-4"
      style={{ gridTemplateColumns: `repeat(${colCount}, minmax(0, 1fr))` }}
    >
      {columns.map((col, colIdx) => (
        <div key={colIdx} className="flex min-w-0 flex-col gap-2.5 sm:gap-3.5 md:gap-4">
          {col.map(({ event, index }) => (
            <EventCard
              key={event.id}
              event={event}
              index={index}
              followed={follows.includes(event.id)}
              bookmarked={bookmarks.includes(event.id)}
              extraCommentCount={extraCommentCounts[event.id] || 0}
              onOpen={onOpen}
              onToggleFollow={onToggleFollow}
              onToggleBookmark={onToggleBookmark}
              onShare={onShare}
              onToast={onToast}
            />
          ))}
        </div>
      ))}
    </div>
  );
}
