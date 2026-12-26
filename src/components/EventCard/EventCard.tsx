import { useState } from 'react';
import { motion } from 'framer-motion';
import type { HotEvent } from '@/types/event';
import { getEventStatusMeta } from '@/services/verificationService';
import { formatShortTime } from '@/utils/date';

interface EventCardProps {
  event: HotEvent;
  index: number;
  followed?: boolean;
  bookmarked?: boolean;
  extraCommentCount?: number;
  onOpen: (id: string) => void;
  onToggleFollow?: (id: string) => void;
  onToggleBookmark?: (id: string) => void;
  onShare?: (event: HotEvent) => void;
  onToast?: (msg: string) => void;
}

const ASPECT_CLASS: Record<HotEvent['coverAspect'], string> = {
  '4/3': 'aspect-[4/3]',
  '3/4': 'aspect-[3/4]',
  '1/1': 'aspect-square',
};

export function EventCard({ event, index, onOpen }: EventCardProps) {
  const [imgFailed, setImgFailed] = useState(false);
  const statusMeta = getEventStatusMeta(event.status);

  return (
    <motion.article
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.28, delay: Math.min(index * 0.035, 0.28), ease: [0.22, 1, 0.36, 1] }}
      className="group relative flex flex-col overflow-hidden rounded-2xl border border-[#F0F0F0] bg-white peanut-shadow-soft transition-shadow hover:peanut-shadow-card"
    >
      <button
        type="button"
        onClick={() => onOpen(event.id)}
        className="block w-full text-left"
        aria-label={`查看事件详情：${event.title}`}
      >
        <div className={`relative w-full overflow-hidden bg-[#F4F4F5] ${ASPECT_CLASS[event.coverAspect]}`}>
          {!imgFailed ? (
            <img
              src={event.cover}
              alt={event.title}
              loading={index < 4 ? 'eager' : 'lazy'}
              referrerPolicy="no-referrer"
              onError={() => setImgFailed(true)}
              className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
            />
          ) : (
            <div className="flex h-full w-full flex-col justify-end bg-gradient-to-br from-[#F7F7F8] via-[#F0F0F2] to-[#E8E8EC] p-4">
              <span className="text-[12px] font-medium text-[#888888]">{event.category}</span>
              <span className="mt-1 line-clamp-2 font-display text-[15px] font-semibold text-[#303030]">
                {event.title}
              </span>
            </div>
          )}
          <div className="pointer-events-none absolute inset-x-0 top-0 h-14 bg-gradient-to-b from-black/25 to-transparent" />
          <div className="absolute left-2.5 top-2.5 flex items-center gap-1.5">
            <span
              className="rounded-md px-2 py-0.5 text-[11px] font-semibold backdrop-blur-sm"
              style={{ color: statusMeta.fg, backgroundColor: 'rgba(255,255,255,0.92)' }}
            >
              {statusMeta.label}
            </span>
          </div>
          {event.isMock && (
            <span className="absolute right-2.5 top-2.5 rounded-md bg-black/50 px-1.5 py-0.5 text-[10px] font-medium text-white backdrop-blur-sm">
              示例
            </span>
          )}
        </div>

        <div className="px-3 pb-3 pt-2.5">
          <h3 className="line-clamp-2 font-display text-[14px] font-semibold leading-[1.42] text-[#303030] sm:text-[15px]">
            {event.title}
          </h3>
          <p className="mt-1 line-clamp-2 text-[12px] leading-[1.5] text-[#888888]">
            {event.summary}
          </p>
          <p className="mt-2 truncate text-[11.5px] text-[#888888] tabular-nums">
            <span className="font-medium text-[#555555]">{event.category}</span>
            <span className="mx-1.5 text-[#D8D8D8]">·</span>
            <span>{event.sourceCount} 个来源</span>
            <span className="mx-1.5 text-[#D8D8D8]">·</span>
            <span>{formatShortTime(event.updatedAt)}</span>
          </p>
        </div>
      </button>
    </motion.article>
  );
}
