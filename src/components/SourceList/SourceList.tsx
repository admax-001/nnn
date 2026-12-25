import { ExternalLink } from 'lucide-react';
import type { SourceItem } from '@/types/source';
import {
  countIndependentGroups,
  groupSourcesByCategory,
  SOURCE_CATEGORY_DESC,
} from '@/services/sourceService';

interface SourceListProps {
  sources: SourceItem[];
}

export function SourceList({ sources }: SourceListProps) {
  const independentCount = countIndependentGroups(sources);
  const grouped = groupSourcesByCategory(sources);

  if (sources.length === 0) {
    return (
      <p className="rounded-2xl border border-[#F0F0F0] bg-[#FAFAFA] px-4 py-6 text-center text-[13px] text-[#888888]">
        暂无可追溯的外部信源记录。
      </p>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-[#FAFAFA] px-3.5 py-2.5 text-[12.5px] text-[#555555]">
        <span>
          共收录 <strong className="text-[#303030] tabular-nums">{sources.length}</strong> 条来源，归属{' '}
          <strong className="text-[#303030] tabular-nums">{independentCount}</strong> 组独立信源。
        </span>
        <span className="text-[11.5px] text-[#888888]">多次转载同一出处不重复计为独立证据</span>
      </div>

      <div className="space-y-4">
        {grouped.map(group => (
          <div key={group.category} className="space-y-2">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <h4 className="font-display text-[13.5px] font-semibold text-[#303030]">
                {group.category}（{group.items.length}）
              </h4>
              <span className="text-[11.5px] text-[#888888]">
                {SOURCE_CATEGORY_DESC[group.category]}
              </span>
            </div>

            <div className="divide-y divide-[#F3F3F3] overflow-hidden rounded-2xl border border-[#F0F0F0] bg-white">
              {group.items.map(item => (
                <div key={item.id} className="px-4 py-3 text-[13px]">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0 flex-1">
                      <p className="font-medium text-[#303030]">{item.title}</p>
                      <p className="mt-0.5 text-[12px] text-[#777777]">
                        发布者：{item.publisher}
                      </p>
                    </div>
                    {item.url && (
                      <a
                        href={item.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex shrink-0 items-center gap-1 rounded-full bg-[#FFF1F3] px-2.5 py-1 text-[11.5px] font-medium text-[#F52F4F] hover:bg-[#FFE3E8]"
                      >
                        <span>原文</span>
                        <ExternalLink className="h-3 w-3" />
                      </a>
                    )}
                  </div>
                  <p className="mt-1.5 text-[11.5px] text-[#888888] tabular-nums">
                    发布：{item.publishedAt}
                    <span className="mx-1.5 text-[#D8D8D8]">·</span>
                    抓取：{item.fetchedAt}
                    <span className="mx-1.5 text-[#D8D8D8]">·</span>
                    核验：{item.verifiedAt}
                  </p>
                  {item.note && (
                    <p className="mt-1.5 text-[12px] text-[#666666]">{item.note}</p>
                  )}
                </div>
              ))}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
