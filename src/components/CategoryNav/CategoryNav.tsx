import { motion } from 'framer-motion';
import type { EventCategory } from '@/types/event';
import { getCategories } from '@/services/eventService';

interface CategoryNavProps {
  active: EventCategory;
  onChange: (cat: EventCategory) => void;
}

const CATEGORIES = getCategories();

export function CategoryNav({ active, onChange }: CategoryNavProps) {
  return (
    <div className="sticky top-14 z-30 border-b border-[#F0F0F0] bg-white/95 backdrop-blur-md">
      <div className="mx-auto max-w-7xl px-3 sm:px-5">
        <div
          className="no-scrollbar flex items-center gap-1.5 overflow-x-auto py-2"
          role="tablist"
          aria-label="事件分类"
        >
          {CATEGORIES.map(cat => {
            const isActive = cat === active;
            return (
              <button
                key={cat}
                type="button"
                role="tab"
                aria-selected={isActive}
                onClick={() => onChange(cat)}
                className={`relative shrink-0 whitespace-nowrap rounded-full px-3.5 py-2 text-[14px] leading-none transition-colors ${
                  isActive
                    ? 'font-semibold text-[#303030]'
                    : 'font-medium text-[#666666] hover:bg-[#F5F5F5] hover:text-[#303030]'
                }`}
                style={{ minHeight: 36 }}
              >
                {isActive && (
                  <motion.span
                    layoutId="peanut-cat-pill"
                    transition={{ type: 'spring', stiffness: 460, damping: 34 }}
                    className="absolute inset-0 rounded-full bg-[#EFEFEF]"
                  />
                )}
                <span className="relative z-10">{cat}</span>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
