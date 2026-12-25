import { CheckCircle2, HelpCircle, ShieldAlert } from 'lucide-react';
import type { VerificationClaim } from '@/types/analysis';
import { getVerificationMeta } from '@/services/verificationService';

interface VerificationCardProps {
  claims: VerificationClaim[];
}

export function VerificationCard({ claims }: VerificationCardProps) {
  if (claims.length === 0) {
    return (
      <p className="rounded-2xl border border-[#F0F0F0] bg-[#FAFAFA] px-4 py-6 text-center text-[13px] text-[#888888]">
        当前暂未录入具体核查条目。
      </p>
    );
  }

  return (
    <div className="space-y-3">
      {claims.map(claim => {
        const meta = getVerificationMeta(claim.status);
        const Icon =
          meta.tone === 'verified'
            ? CheckCircle2
            : meta.tone === 'doubt'
              ? ShieldAlert
              : HelpCircle;

        return (
          <article
            key={claim.id}
            className="overflow-hidden rounded-2xl border border-[#F0F0F0] bg-white"
          >
            <div className="flex flex-wrap items-start justify-between gap-2 border-b border-[#F5F5F5] px-4 py-3">
              <div className="min-w-0 flex-1">
                <p className="text-[11.5px] text-[#888888]">原始说法</p>
                <h4 className="mt-0.5 font-display text-[14.5px] font-semibold text-[#303030]">
                  {claim.originalClaim}
                </h4>
              </div>
              <span
                className="inline-flex shrink-0 items-center gap-1 rounded-md px-2.5 py-1 text-[12px] font-semibold"
                style={{ color: meta.fg, backgroundColor: meta.bg }}
              >
                <Icon className="h-3.5 w-3.5" />
                <span>{meta.label}</span>
              </span>
            </div>

            <div className="grid gap-3 px-4 py-3.5 text-[13px] leading-[1.6] text-[#444444] sm:grid-cols-2">
              <div>
                <p className="text-[11.5px] font-medium text-[#888888]">核查依据</p>
                <p className="mt-0.5">{claim.evidence}</p>
              </div>
              <div>
                <p className="text-[11.5px] font-medium text-[#888888]">资料来源</p>
                <p className="mt-0.5">{claim.source}</p>
              </div>
              <div className="sm:col-span-2">
                <p className="text-[11.5px] font-medium text-[#888888]">分析说明</p>
                <p className="mt-0.5">{claim.analysis}</p>
              </div>
              <div className="rounded-xl bg-[#FAFAFA] px-3 py-2 sm:col-span-2">
                <p className="text-[11.5px] font-medium text-[#888888]">核验结论</p>
                <p className="mt-0.5 font-medium text-[#303030]">{claim.conclusion}</p>
              </div>
            </div>
          </article>
        );
      })}
    </div>
  );
}
