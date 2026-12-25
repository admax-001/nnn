import { ArrowLeft, CheckCircle2, HelpCircle, ShieldAlert } from 'lucide-react';
import { PeanutLogo } from '@/components/Header/Header';

interface GuidePageProps {
  mode: 'guide' | 'about';
  onBack: () => void;
}

export function GuidePage({ mode, onBack }: GuidePageProps) {
  return (
    <div className="mx-auto max-w-3xl px-3 pb-24 pt-4 sm:px-5 md:pb-14">
      <button
        type="button"
        onClick={onBack}
        className="mb-3 inline-flex h-10 items-center gap-1.5 rounded-full px-3 text-[13.5px] font-medium text-[#555555] hover:bg-[#F5F5F5]"
      >
        <ArrowLeft className="h-4 w-4" />
        <span>返回</span>
      </button>

      {mode === 'guide' ? (
        <div className="space-y-4">
          <div className="rounded-3xl border border-[#F0F0F0] bg-white p-5 sm:p-6 peanut-shadow-soft">
            <h1 className="font-display text-[22px] font-bold text-[#303030]">使用说明</h1>
            <p className="mt-2 text-[14px] leading-[1.7] text-[#555555]">
              花生是一款网络热点事件分析与内容真实性鉴别工具。我们希望让复杂的网络事件变得清晰好懂，帮助你轻松了解全貌，而不被情绪和片面信息带节奏。
            </p>
          </div>

          <div className="rounded-2xl border border-[#F0F0F0] bg-white p-5">
            <h2 className="font-display text-[16px] font-semibold text-[#303030]">如何读懂状态颜色</h2>
            <div className="mt-3 space-y-2.5 text-[13.5px]">
              <div className="flex items-start gap-2.5 rounded-xl bg-[#EEF8F2] p-3 text-[#1E7A50]">
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
                <div>
                  <p className="font-semibold">已核实 / 已有权威来源</p>
                  <p className="text-[12.5px] opacity-90">已有可追溯的官方通报、原始文件或独立交叉印证证据。</p>
                </div>
              </div>
              <div className="flex items-start gap-2.5 rounded-xl bg-[#FFF6EB] p-3 text-[#B85D0E]">
                <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0" />
                <div>
                  <p className="font-semibold">存疑 / 多方说法不一致 / 持续发展中</p>
                  <p className="text-[12.5px] opacity-90">存在分歧、关键上下文缺失或仍在发酵，暂不适合下绝对结论。</p>
                </div>
              </div>
              <div className="flex items-start gap-2.5 rounded-xl bg-[#F3F4F6] p-3 text-[#666B73]">
                <HelpCircle className="mt-0.5 h-4 w-4 shrink-0" />
                <div>
                  <p className="font-semibold">未证实 / 证据不足 / 暂时无法判断</p>
                  <p className="text-[12.5px] opacity-90">缺乏可核验一手来源，已单独标注并提示保持审慎。</p>
                </div>
              </div>
            </div>
          </div>

          <div className="rounded-2xl border border-[#F0F0F0] bg-white p-5">
            <h2 className="font-display text-[16px] font-semibold text-[#303030]">什么是「三+一分析模式」</h2>
            <ul className="mt-2.5 space-y-2 text-[13.5px] leading-[1.65] text-[#555555] list-disc pl-5">
              <li><strong>官方政策</strong>：梳理相关法规、主管单位通报与已确认事实。</li>
              <li><strong>商业逐利</strong>：分析涉事机构或平台的成本结构与商业逻辑，区分事实与推测。</li>
              <li><strong>民生公正</strong>：聚焦对普通人生活、权益与公共秩序的长期影响。</li>
              <li><strong>+1 小道推断</strong>：把未经证实的流传猜测单独隔离，明确标出证据缺口与替代解释。</li>
            </ul>
          </div>
        </div>
      ) : (
        <div className="rounded-3xl border border-[#F0F0F0] bg-white p-6 peanut-shadow-soft">
          <div className="flex items-center gap-3">
            <PeanutLogo />
            <div>
              <h1 className="font-display text-[22px] font-bold text-[#303030]">关于花生</h1>
              <p className="text-[12.5px] text-[#888888]">网络热点事件分析与内容真实性鉴别平台</p>
            </div>
          </div>
          <p className="mt-4 text-[14px] leading-[1.8] text-[#444444]">
            花生秉持「真实性优先于流量，证据优先于情绪，时间线优先于片面结论」的原则。我们不追逐制造对立的标题党叙事，也不把未经证实的传言包装成既定事实。
          </p>
          <p className="mt-3 text-[13.5px] leading-[1.8] text-[#666666]">
            当前版本内置的标注「示例」卡片仅用于展示平台的内容结构、时间轴分类与多角度分析模型；你在「分析」页提交的链接、视频、图片或文本会尝试连接真实后端核查接口。
          </p>
        </div>
      )}
    </div>
  );
}
