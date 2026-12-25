import { useMemo, useState } from 'react';
import type { TimeKind, TimelineNode } from '@/types/event';

export function useTimeline(nodes: TimelineNode[]) {
  const [filterKind, setFilterKind] = useState<TimeKind | '全部'>('全部');
  const [expandedIds, setExpandedIds] = useState<Set<string>>(() => {
    const first = nodes.slice(0, 2).map(n => n.id);
    return new Set(first);
  });

  const filteredNodes = useMemo(() => {
    if (filterKind === '全部') return nodes;
    return nodes.filter(n => n.timeKind === filterKind);
  }, [nodes, filterKind]);

  const availableKinds = useMemo(() => {
    const set = new Set<TimeKind>();
    for (const n of nodes) set.add(n.timeKind);
    return Array.from(set);
  }, [nodes]);

  const toggle = (id: string) => {
    setExpandedIds(prev => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const expandAll = () => setExpandedIds(new Set(nodes.map(n => n.id)));
  const collapseAll = () => setExpandedIds(new Set());

  return {
    filterKind,
    setFilterKind,
    availableKinds,
    filteredNodes,
    expandedIds,
    toggle,
    expandAll,
    collapseAll,
  };
}
