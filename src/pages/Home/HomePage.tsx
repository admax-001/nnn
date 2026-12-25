import { useMemo } from 'react';
import { ArrowRight, Sparkles } from 'lucide-react';
import type { EventCategory, HotEvent } from '@/types/event';
import { filterAndSortEvents } from '@/services/eventService';
import { CategoryNav } from '@/components/CategoryNav/CategoryNav';
import { EventFeed } from '@/components/EventFeed/EventFeed';

interface HomePageProps {
  events: HotEvent[];
  loading: boolean;
  category: EventCategory;
  defaultSort: 'recommended' | 'latest' | 'heat';
  showMockBanner: boolean;
  follows: string[];
  bookmarks: string[];
  extraCommentCounts: Record<string, number>;
  onCategoryChange: (cat: EventCategory) => void;
  onOpenEvent: (id: string) => void;
  onToggleFollow: (id: string) => void;
  onToggleBookmark: (id: string) => void;
  onShare: (event: HotEvent) => void;
  onToast: (msg: string) => void;
  onGoAnalyze: () => void;
}

export function HomePage({
  events,
  loading,
  category,
  defaultSort,
  showMockBanner,
  follows,
  bookmarks,
  extraCommentCounts,
  onCategoryChange,
  onOpenEvent,
  onToggleFollow,
  onToggleBookmark,
  onShare,
  onToast,
  onGoAnalyze,
}: HomePageProps) {
  const feedEvents = useMemo(
    () => filterAndSortEvents(events, { category, sort: defaultSort }),
    [events, category, defaultSort]
  );

  const hasMock = feedEvents.some(e => e.isMock);

  return (
    <div>
      <CategoryNav active={category} onChange={onCategoryChange} />

      <div className="mx-auto max-w-7xl px-3 pb-24 pt-3 sm:px-5 md:pb-12">
        {/* 醒目但轻量的“提交内容，开始分析”入口 */}
        <div className="mb-3.5 flex items-center justify-between gap-3 rounded-2xl border border-[#F5DCE1] bg-[#FFF8F9] px-3.5 py-2.5 sm:px-4 sm:py-3">
          <div className="flex min-w-0 items-center gap-2.5">
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-[#F52F4F] text-white">
              <Sparkles className="h-4 w-4" />
            </span>
            <div className="min-w-0">
              <p className="truncate font-display text-[13.5px] font-semibold text-[#303030] sm:text-[14px]">
                看到一条热议消息？先别急着下结论
              </p>
              <p className="hidden truncate text-[12px] text-[#777777] sm:block">
                粘贴链接、上传视频/图片/文档，梳理时间线与三+一多角度分析
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onGoAnalyze}
            className="inline-flex h-9 shrink-0 items-center gap-1 rounded-full bg-[#F52F4F] px-3.5 text-[12.5px] font-semibold text-white transition-colors hover:bg-[#DE2342] sm:h-10 sm:px-4 sm:text-[13px]"
          >
            <span>提交内容，开始分析</span>
            <ArrowRight className="h-3.5 w-3.5" />
          </button>
        </div>

        <EventFeed
          events={feedEvents}
          loading={loading}
          follows={follows}
          bookmarks={bookmarks}
          extraCommentCounts={extraCommentCounts}
          onOpen={onOpenEvent}
          onToggleFollow={onToggleFollow}
          onToggleBookmark={onToggleBookmark}
          onShare={onShare}
          onToast={onToast}
          onResetFilter={() => onCategoryChange('推荐')}
        />

        {showMockBanner && hasMock && (
          <p className="mt-8 text-center text-[12px] text-[#999999]">
            标注「示例」的事件卡片为展示分析结构与时间轴的演示数据，不指向现实特定企业或个人。真实提交将接入核查接口。
          </p>
        )}
      </div>
    </div>
  );
}
