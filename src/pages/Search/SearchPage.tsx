import { useEffect } from 'react';
import { Search, X } from 'lucide-react';
import type { HotEvent } from '@/types/event';
import { getCategories, getEventStatuses } from '@/services/eventService';
import { useSearch } from '@/hooks/useSearch';
import { EventFeed } from '@/components/EventFeed/EventFeed';

interface SearchPageProps {
  events: HotEvent[];
  loading: boolean;
  initialQuery: string;
  follows: string[];
  bookmarks: string[];
  extraCommentCounts: Record<string, number>;
  onOpenEvent: (id: string) => void;
  onToggleFollow: (id: string) => void;
  onToggleBookmark: (id: string) => void;
  onShare: (event: HotEvent) => void;
  onToast: (msg: string) => void;
}

const CATEGORIES = getCategories();
const STATUSES = getEventStatuses();

export function SearchPage({
  events,
  loading,
  initialQuery,
  follows,
  bookmarks,
  extraCommentCounts,
  onOpenEvent,
  onToggleFollow,
  onToggleBookmark,
  onShare,
  onToast,
}: SearchPageProps) {
  const {
    query,
    setQuery,
    category,
    setCategory,
    status,
    setStatus,
    sort,
    setSort,
    results,
    hotSuggestions,
  } = useSearch(events, initialQuery);

  useEffect(() => {
    setQuery(initialQuery);
  }, [initialQuery]);

  return (
    <div className="mx-auto max-w-7xl px-3 pb-24 pt-4 sm:px-5 md:pb-12">
      <div className="rounded-2xl border border-[#F0F0F0] bg-white p-4 peanut-shadow-soft">
        <div className="relative">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#888888]" />
          <input
            type="search"
            value={query}
            onChange={e => setQuery(e.target.value)}
            placeholder="搜索热点事件、人物机构、标签或争议关键词…"
            className="h-11 w-full rounded-full border border-[#E5E5E5] bg-[#FAFAFA] pl-10 pr-10 text-[14px] text-[#303030] placeholder:text-[#999999] focus:border-[#F52F4F] focus:bg-white focus:outline-none"
          />
          {query && (
            <button
              type="button"
              onClick={() => setQuery('')}
              className="absolute right-2.5 top-1/2 inline-flex h-7 w-7 -translate-y-1/2 items-center justify-center rounded-full text-[#888888] hover:bg-[#EAEAEA]"
              aria-label="清空"
            >
              <X className="h-4 w-4" />
            </button>
          )}
        </div>

        <div className="mt-3 flex flex-wrap gap-1.5">
          {hotSuggestions.map(term => (
            <button
              key={term}
              type="button"
              onClick={() => setQuery(term)}
              className="rounded-full bg-[#F5F5F5] px-2.5 py-1 text-[12px] text-[#555555] hover:bg-[#FFF1F3] hover:text-[#F52F4F]"
            >
              {term}
            </button>
          ))}
        </div>

        <div className="mt-4 grid gap-3 border-t border-[#F4F4F4] pt-3.5 sm:grid-cols-3">
          <div>
            <label className="mb-1 block text-[11.5px] font-medium text-[#888888]">分类</label>
            <select
              value={category}
              onChange={e => setCategory(e.target.value as any)}
              className="h-10 w-full rounded-xl border border-[#E5E5E5] bg-[#FAFAFA] px-3 text-[13px] text-[#303030]"
            >
              {CATEGORIES.map(cat => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="mb-1 block text-[11.5px] font-medium text-[#888888]">核验状态</label>
            <select
              value={status}
              onChange={e => setStatus(e.target.value as any)}
              className="h-10 w-full rounded-xl border border-[#E5E5E5] bg-[#FAFAFA] px-3 text-[13px] text-[#303030]"
            >
              <option value="全部">全部状态</option>
              {STATUSES.map(st => (
                <option key={st} value={st}>
                  {st}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="mb-1 block text-[11.5px] font-medium text-[#888888]">排序方式</label>
            <select
              value={sort}
              onChange={e => setSort(e.target.value as any)}
              className="h-10 w-full rounded-xl border border-[#E5E5E5] bg-[#FAFAFA] px-3 text-[13px] text-[#303030]"
            >
              <option value="recommended">综合推荐（热度 + 完整度）</option>
              <option value="latest">最新更新</option>
              <option value="heat">讨论热度</option>
            </select>
          </div>
        </div>
      </div>

      <p className="mb-3 mt-5 text-[13px] text-[#777777] tabular-nums">
        共筛选出 <strong className="text-[#303030]">{results.length}</strong> 条相关事件
      </p>

      <EventFeed
        events={results}
        loading={loading}
        follows={follows}
        bookmarks={bookmarks}
        extraCommentCounts={extraCommentCounts}
        onOpen={onOpenEvent}
        onToggleFollow={onToggleFollow}
        onToggleBookmark={onToggleBookmark}
        onShare={onShare}
        onToast={onToast}
        onResetFilter={() => {
          setQuery('');
          setCategory('推荐');
          setStatus('全部');
        }}
      />
    </div>
  );
}
