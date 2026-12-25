import { useMemo, useState } from 'react';
import type { EventCategory, EventStatus, HotEvent } from '@/types/event';
import { filterAndSortEvents } from '@/services/eventService';

export function useSearch(
  events: HotEvent[],
  initialQuery = '',
  defaultSort: 'recommended' | 'latest' | 'heat' = 'recommended'
) {
  const [query, setQuery] = useState(initialQuery);
  const [category, setCategory] = useState<EventCategory>('推荐');
  const [status, setStatus] = useState<EventStatus | '全部'>('全部');
  const [sort, setSort] = useState<'recommended' | 'latest' | 'heat'>(defaultSort);

  const results = useMemo(
    () => filterAndSortEvents(events, { category, query, status, sort }),
    [events, category, query, status, sort]
  );

  const hotSuggestions = useMemo(() => {
    const tagSet = new Set<string>();
    for (const e of events.slice(0, 8)) {
      for (const t of e.tags.slice(0, 2)) tagSet.add(t);
    }
    return ['咖啡容量', 'AI推送', '外卖补贴', '剪辑视频', ...Array.from(tagSet)].slice(0, 8);
  }, [events]);

  return {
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
  };
}
