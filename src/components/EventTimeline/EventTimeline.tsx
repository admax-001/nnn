import { AnimatePresence, motion } from 'framer-motion';
import { ChevronDown, Clock, ExternalLink } from 'lucide-react';
import type { TimeKind, TimelineNode } from '@/types/event';
import { useTimeline } from '@/hooks/useTimeline';

interface EventTimelineProps {
  nodes: TimelineNode[];
}

const TIME_KIND_STYLE: Record<TimeKind, { fg: string; bg: string }> = {
  '事件实际发生时间': { fg: '#1D4573', bg: '#F2F6FC' },
  '内容首次发布时间': { fg: '#8A4B11', bg: '#FFF7EE' },
  '媒体报道时间': { fg: '#1E6446', bg: '#F0F8F4' },
  '官方回应时间': { fg: '#1E7A50', bg: '#EEF8F2' },
  '时间待核实': { fg: '#666B73', bg: '#F3F4F6' },
};

const CRED_STYLE: Record<TimelineNode['credibility'], string> = {
  高: 'text-[#1E7A50]',
  中: 'text-[#B85D0E]',
  待核实: 'text-[#666B73]',
};

export function EventTimeline({ nodes }: EventTimelineProps) {
  const {
    filterKind,
    setFilterKind,
    availableKinds,
    filteredNodes,
    expandedIds,
    toggle,
    expandAll,
    collapseAll,
  } = useTimeline(nodes);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="no-scrollbar flex items-center gap-1.5 overflow-x-auto pb-1">
          <button
            type="button"
            onClick={() => setFilterKind('全部')}
            className={`shrink-0 rounded-full px-3 py-1.5 text-[12px] font-medium transition-colors ${
              filterKind === '全部'
                ? 'bg-[#303030] text-white'
                : 'bg-[#F5F5F5] text-[#666666] hover:bg-[#EAEAEA]'
            }`}
          >
            全部时间（{nodes.length}）
          </button>
          {availableKinds.map(kind => (
            <button
              key={kind}
              type="button"
              onClick={() => setFilterKind(kind)}
              className={`shrink-0 rounded-full px-3 py-1.5 text-[12px] font-medium transition-colors ${
                filterKind === kind
                  ? 'bg-[#F52F4F] text-white'
                  : 'bg-[#F5F5F5] text-[#666666] hover:bg-[#EAEAEA]'
              }`}
            >
              {kind}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-3 text-[12px]">
          <button
            type="button"
            onClick={expandAll}
            className="font-medium text-[#666666] hover:text-[#303030]"
          >
            全部展开
          </button>
          <button
            type="button"
            onClick={collapseAll}
            className="font-medium text-[#666666] hover:text-[#303030]"
          >
            全部收起
          </button>
        </div>
      </div>

      <div className="relative pl-6">
        <div className="absolute bottom-2 left-[9px] top-2 w-px bg-[#E8E8E8]" />
        <div className="space-y-3">
          {filteredNodes.map(node => {
            const expanded = expandedIds.has(node.id);
            const tkStyle = TIME_KIND_STYLE[node.timeKind] || TIME_KIND_STYLE['时间待核实'];
            return (
              <div key={node.id} className="relative">
                <span
                  className="absolute -left-[22px] top-4 h-3 w-3 rounded-full border-2 border-white ring-1 ring-[#D8D8D8]"
                  style={{ backgroundColor: tkStyle.fg }}
                />

                <div className="overflow-hidden rounded-2xl border border-[#F0F0F0] bg-white">
                  <button
                    type="button"
                    onClick={() => toggle(node.id)}
                    className="flex w-full items-start justify-between gap-3 px-4 py-3 text-left transition-colors hover:bg-[#FAFAFA]"
                    aria-expanded={expanded}
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2 text-[11.5px]">
                        <span
                          className="rounded-md px-1.5 py-0.5 font-medium"
                          style={{ color: tkStyle.fg, backgroundColor: tkStyle.bg }}
                        >
                          {node.timeKind}
                        </span>
                        <span className="inline-flex items-center gap-1 text-[#888888] tabular-nums">
                          <Clock className="h-3 w-3" />
                          {node.timeLabel}
                        </span>
                        <span className={`font-medium ${CRED_STYLE[node.credibility]}`}>
                          可信度：{node.credibility}
                        </span>
                      </div>
                      <p className="mt-1.5 font-display text-[14.5px] font-semibold text-[#303030]">
                        {node.stage}
                      </p>
                    </div>
                    <ChevronDown
                      className={`mt-1 h-4 w-4 shrink-0 text-[#999999] transition-transform ${
                        expanded ? 'rotate-180' : ''
                      }`}
                    />
                  </button>

                  <AnimatePresence initial={false}>
                    {expanded && (
                      <motion.div
                        initial={{ height: 0, opacity: 0 }}
                        animate={{ height: 'auto', opacity: 1 }}
                        exit={{ height: 0, opacity: 0 }}
                        transition={{ duration: 0.2 }}
                        className="overflow-hidden"
                      >
                        <div className="border-t border-[#F4F4F4] bg-[#FCFCFC] px-4 py-3 text-[13px] leading-[1.65] text-[#444444]">
                          <p>{node.description}</p>
                          <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 text-[12px] text-[#777777]">
                            <span>
                              来源：{node.sourceName}
                              <span className="mx-1.5 text-[#D8D8D8]">·</span>
                              发布时间：{node.sourcePublishedAt}
                            </span>
                            {node.sourceUrl && (
                              <a
                                href={node.sourceUrl}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex items-center gap-1 font-medium text-[#F52F4F] hover:underline"
                              >
                                <span>查看原出处</span>
                                <ExternalLink className="h-3 w-3" />
                              </a>
                            )}
                          </div>
                          {node.evidenceNote && (
                            <p className="mt-2 rounded-lg bg-[#F5F5F6] px-2.5 py-1.5 text-[12px] text-[#666666]">
                              证据备注：{node.evidenceNote}
                            </p>
                          )}
                        </div>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
