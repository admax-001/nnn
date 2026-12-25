import { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { ArrowUpRight, Search, X } from 'lucide-react';
import type { HotEvent } from '@/types/event';
import { filterAndSortEvents } from '@/services/eventService';
import { getEventStatusMeta } from '@/services/verificationService';

interface SearchPanelProps {
  open: boolean;
  events: HotEvent[];
  onClose: () => void;
  onSelectEvent: (id: string) => void;
  onSubmitSearch: (q: string) => void;
}

const HOT_TERMS = ['咖啡容量', 'AI推送', '外卖补贴', '剪辑视频', '医保缴费', '海运港口'];

export function SearchPanel({
  open,
  events,
  onClose,
  onSelectEvent,
  onSubmitSearch,
}: SearchPanelProps) {
  const [query, setQuery] = useState('');
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (open) {
      setTimeout(() => inputRef.current?.focus(), 60);
    }
  }, [open]);

  const matches = useMemo(() => {
    if (!query.trim()) return events.slice(0, 5);
    return filterAndSortEvents(events, { query }).slice(0, 6);
  }, [events, query]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onSubmitSearch(query.trim());
    onClose();
  };

  return (
    <AnimatePresence>
      {open && (
        <>
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            className="fixed inset-0 z-50 bg-black/30 backdrop-blur-[2px]"
          />
          <motion.div
            initial={{ opacity: 0, y: -18 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -18 }}
            transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
            className="fixed inset-x-0 top-0 z-50 border-b border-[#F0F0F0] bg-white shadow-xl"
            role="dialog"
            aria-label="搜索热点事件"
          >
            <div className="mx-auto max-w-3xl px-4 pb-5 pt-3">
              <form onSubmit={handleSubmit} className="flex items-center gap-2">
                <div className="relative flex-1">
                  <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#888888]" />
                  <input
                    ref={inputRef}
                    type="search"
                    value={query}
                    onChange={e => setQuery(e.target.value)}
                    placeholder="搜索热点事件、人物机构、关键词或标签…"
                    className="h-11 w-full rounded-full border border-[#EAEAEA] bg-[#F7F7F7] pl-10 pr-10 text-[14px] text-[#303030] placeholder:text-[#999999] focus:border-[#F52F4F] focus:bg-white focus:outline-none"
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
                <button
                  type="button"
                  onClick={onClose}
                  className="inline-flex h-11 shrink-0 items-center px-2 text-[14px] font-medium text-[#666666] hover:text-[#303030]"
                >
                  取消
                </button>
              </form>

              <div className="mt-4">
                <p className="mb-2 text-[12px] font-medium text-[#888888]">热门关键词</p>
                <div className="flex flex-wrap gap-2">
                  {HOT_TERMS.map(term => (
                    <button
                      key={term}
                      type="button"
                      onClick={() => {
                        setQuery(term);
                        onSubmitSearch(term);
                        onClose();
                      }}
                      className="rounded-full bg-[#F5F5F5] px-3 py-1.5 text-[12.5px] text-[#444444] transition-colors hover:bg-[#FFF1F3] hover:text-[#F52F4F]"
                    >
                      {term}
                    </button>
                  ))}
                </div>
              </div>

              <div className="mt-5">
                <div className="mb-2 flex items-center justify-between">
                  <p className="text-[12px] font-medium text-[#888888]">
                    {query.trim() ? `匹配结果（${matches.length}）` : '近期关注事件'}
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      onSubmitSearch(query.trim());
                      onClose();
                    }}
                    className="inline-flex items-center gap-1 text-[12px] font-medium text-[#F52F4F]"
                  >
                    <span>进入筛选页</span>
                    <ArrowUpRight className="h-3.5 w-3.5" />
                  </button>
                </div>

                {matches.length === 0 ? (
                  <p className="rounded-xl bg-[#FAFAFA] py-6 text-center text-[13px] text-[#888888]">
                    没有直接匹配，按回车查看更多筛选条件
                  </p>
                ) : (
                  <div className="divide-y divide-[#F4F4F4]">
                    {matches.map(evt => {
                      const sm = getEventStatusMeta(evt.status);
                      return (
                        <button
                          key={evt.id}
                          type="button"
                          onClick={() => {
                            onSelectEvent(evt.id);
                            onClose();
                          }}
                          className="flex w-full items-center gap-3 py-2.5 text-left transition-colors hover:bg-[#FAFAFA]"
                        >
                          <img
                            src={evt.cover}
                            alt=""
                            referrerPolicy="no-referrer"
                            className="h-11 w-14 shrink-0 rounded-lg object-cover bg-[#F4F4F5]"
                          />
                          <div className="min-w-0 flex-1">
                            <p className="truncate text-[13.5px] font-medium text-[#303030]">
                              {evt.title}
                            </p>
                            <p className="mt-0.5 text-[11.5px] text-[#888888]">
                              {evt.category}
                              <span className="mx-1.5 text-[#D8D8D8]">·</span>
                              <span style={{ color: sm.fg }}>{sm.label}</span>
                            </p>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>
          </motion.div>
        </>
      )}
    </AnimatePresence>
  );
}
