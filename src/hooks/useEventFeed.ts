import { useCallback, useEffect, useState } from 'react';
import type { HotEvent } from '@/types/event';
import { fetchAllEvents, hydrateServerEventDetail } from '@/services/eventService';

export function useEventFeed() {
  const [events, setEvents] = useState<HotEvent[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await fetchAllEvents();
      setEvents(data);
    } catch {
      setError('加载事件列表失败，请稍后刷新重试。');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const hydrateDetail = useCallback(async (eventId: string) => {
    const target = events.find(e => e.id === eventId);
    if (!target || !target.analysisId) return;
    const hydrated = await hydrateServerEventDetail(target);
    setEvents(prev => prev.map(e => (e.id === eventId ? hydrated : e)));
  }, [events]);

  return { events, loading, error, reload: load, hydrateDetail };
}
