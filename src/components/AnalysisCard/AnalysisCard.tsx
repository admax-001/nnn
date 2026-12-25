import { useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { AlertCircle, ChevronDown, Landmark, Scale, TrendingUp } from 'lucide-react';
import type { ThreePlusOneAnalysis } from '@/types/analysis';

interface AnalysisCardProps {
  analysis: ThreePlusOneAnalysis;
}

export function AnalysisCard({ analysis }: AnalysisCardProps) {
  const [openKey, setOpenKey] = useState<string>('official');

  const toggle = (key: string) => setOpenKey(cur => (cur === key ? '' : key));

  const mainAngles = [
    {
      key: 'official',
      title: '官方政策',
      subtitle: '规则、通报与制度背景',
      icon: Landmark,
      bg: '#F2F6FC',
      fg: '#1D4573',
      line: '#D5E2F2',
      summary: analysis.officialPolicy.summary,
      points: analysis.officialPolicy.points,
      extraBlocks: [
        { label: '已确认信息', items: analysis.officialPolicy.confirmedFacts },
        { label: '仍待说明的问题', items: analysis.officialPolicy.openQuestions },
      ],
    },
    {
      key: 'business',
      title: '商业逐利',
      subtitle: '商业逻辑、成本与利益关系',
      icon: TrendingUp,
      bg: '#FFF7EE',
      fg: '#8A4B11',
      line: '#F0DAC1',
      summary: analysis.commercialInterest.summary,
      points: analysis.commercialInterest.points,
      note: analysis.commercialInterest.factVsSpeculationNote,
    },
    {
      key: 'public',
      title: '民生公正',
      subtitle: '公众切身影响与长期后果',
      icon: Scale,
      bg: '#F0F8F4',
      fg: '#1E6446',
      line: '#CBE5D8',
      summary: analysis.publicJustice.summary,
      points: analysis.publicJustice.points,
      note: analysis.publicJustice.longTermImpact,
    },
  ];

  return (
    <div className="space-y-3">
      {mainAngles.map(angle => {
        const Icon = angle.icon;
        const isOpen = openKey === angle.key;
        return (
          <div
            key={angle.key}
            className="overflow-hidden rounded-2xl border"
            style={{ backgroundColor: angle.bg, borderColor: angle.line }}
          >
            <button
              type="button"
              onClick={() => toggle(angle.key)}
              className="flex w-full items-center justify-between gap-3 px-4 py-3.5 text-left"
              aria-expanded={isOpen}
            >
              <div className="flex items-center gap-3">
                <span
                  className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-white/80"
                  style={{ color: angle.fg }}
                >
                  <Icon className="h-[18px] w-[18px]" strokeWidth={1.9} />
                </span>
                <div>
                  <h4 className="font-display text-[15px] font-semibold" style={{ color: angle.fg }}>
                    {angle.title}
                  </h4>
                  <p className="text-[12px] text-[#666666]">{angle.subtitle}</p>
                </div>
              </div>
              <ChevronDown
                className={`h-4 w-4 shrink-0 transition-transform ${isOpen ? 'rotate-180' : ''}`}
                style={{ color: angle.fg }}
              />
            </button>

            <AnimatePresence initial={false}>
              {isOpen && (
                <motion.div
                  initial={{ height: 0, opacity: 0 }}
                  animate={{ height: 'auto', opacity: 1 }}
                  exit={{ height: 0, opacity: 0 }}
                  transition={{ duration: 0.2 }}
                  className="overflow-hidden"
                >
                  <div className="space-y-3 border-t bg-white/65 px-4 py-3.5 text-[13.5px] leading-[1.65] text-[#333333]" style={{ borderColor: angle.line }}>
                    <p>{angle.summary}</p>
                    {angle.points.length > 0 && (
                      <ul className="space-y-1.5 pl-4 text-[13px] list-disc">
                        {angle.points.map((pt, i) => (
                          <li key={i}>{pt}</li>
                        ))}
                      </ul>
                    )}
                    {angle.extraBlocks?.map(block =>
                      block.items.length > 0 ? (
                        <div key={block.label} className="rounded-xl bg-white/90 p-3">
                          <p className="mb-1 text-[12px] font-semibold" style={{ color: angle.fg }}>
                            {block.label}
                          </p>
                          <ul className="space-y-1 pl-4 text-[12.5px] text-[#444444] list-disc">
                            {block.items.map((it, i) => (
                              <li key={i}>{it}</li>
                            ))}
                          </ul>
                        </div>
                      ) : null
                    )}
                    {angle.note && (
                      <p className="rounded-xl bg-white/90 px-3 py-2 text-[12px] text-[#666666]">
                        {angle.note}
                      </p>
                    )}
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        );
      })}

      {/* 独立“+1 小道推断”专区 */}
      <div className="overflow-hidden rounded-2xl border border-dashed border-[#D3D5DB] bg-[#F6F6F7]">
        <div className="flex items-start justify-between gap-2 border-b border-[#E5E7EB] px-4 py-3">
          <div className="flex items-center gap-2.5">
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-white text-[#52565E]">
              <AlertCircle className="h-[17px] w-[17px]" />
            </span>
            <div>
              <h4 className="font-display text-[14.5px] font-semibold text-[#303030]">
                小道推断 · 推测，尚未证实
              </h4>
              <p className="text-[11.5px] text-[#666B73]">
                {analysis.rumorInference.notice}
              </p>
            </div>
          </div>
        </div>

        <div className="space-y-3 p-4">
          {analysis.rumorInference.items.length === 0 ? (
            <p className="text-[13px] text-[#777777]">当前事件暂无可整理的未证实流传推断。</p>
          ) : (
            analysis.rumorInference.items.map(item => (
              <div
                key={item.id}
                className="space-y-2 rounded-xl border border-[#E5E7EB] bg-white p-3.5 text-[12.5px] leading-[1.6] text-[#444444]"
              >
                <div className="flex items-start justify-between gap-2">
                  <p className="font-semibold text-[#303030]">{item.claim}</p>
                  <span className="shrink-0 rounded-md bg-[#F3F4F6] px-2 py-0.5 text-[11px] font-medium text-[#52565E]">
                    可信度：{item.credibility}
                  </span>
                </div>
                <dl className="grid gap-1.5 sm:grid-cols-2">
                  <div>
                    <dt className="text-[11px] text-[#888888]">推断依据</dt>
                    <dd>{item.basis}</dd>
                  </div>
                  <div>
                    <dt className="text-[11px] text-[#888888]">信息来源</dt>
                    <dd>{item.source}</dd>
                  </div>
                  <div>
                    <dt className="text-[11px] text-[#888888]">证据缺口</dt>
                    <dd>{item.evidenceGap}</dd>
                  </div>
                  <div>
                    <dt className="text-[11px] text-[#888888]">其他可能解释</dt>
                    <dd>{item.alternatives}</dd>
                  </div>
                </dl>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
