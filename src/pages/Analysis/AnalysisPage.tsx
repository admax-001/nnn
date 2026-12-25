import { Trash2 } from 'lucide-react';
import type { AnalysisTaskRecord } from '@/types/analysis';
import { UploadPanel } from '@/components/UploadPanel/UploadPanel';
import type { AnalyzePayloadInput } from '@/services/analysisService';
import { formatShortTime } from '@/utils/date';

interface AnalysisPageProps {
  tasks: AnalysisTaskRecord[];
  activeTask: AnalysisTaskRecord | null;
  submitting: boolean;
  onSubmit: (input: AnalyzePayloadInput) => Promise<AnalysisTaskRecord>;
  onDeleteTask: (task: AnalysisTaskRecord) => void;
  onOpenEvent: (id: string) => void;
  onToast: (msg: string) => void;
}

const MODE_LABEL: Record<AnalysisTaskRecord['mode'], string> = {
  url: '链接',
  video: '视频',
  image: '图片',
  document: '文档',
  text: '文本',
};

export function AnalysisPage({
  tasks,
  activeTask,
  submitting,
  onSubmit,
  onDeleteTask,
  onOpenEvent,
  onToast,
}: AnalysisPageProps) {
  return (
    <div className="mx-auto max-w-4xl px-3 pb-24 pt-5 sm:px-5 md:pb-14">
      <div className="mb-5">
        <h1 className="font-display text-[24px] font-bold leading-[1.3] text-[#303030] sm:text-[28px]">
          看到一条消息？先别急着下结论。
        </h1>
        <p className="mt-2 text-[14px] leading-[1.65] text-[#666666]">
          提交网络链接、本地视频、图片、PDF/TXT/DOCX 文档或聊天记录，花生会协助拆解来源、梳理时间线并区分事实与推测。
        </p>
      </div>

      <UploadPanel
        submitting={submitting}
        activeTask={activeTask}
        onSubmit={onSubmit}
        onToast={onToast}
      />

      {/* 三大核心原则 */}
      <div className="mt-6 grid gap-3 sm:grid-cols-3">
        {[
          {
            title: '真实性优先于流量',
            desc: '不制造对立、不夸大争议，未证实的传言一律单独标注。',
          },
          {
            title: '证据优先于情绪',
            desc: '区分官方通报、当事方材料、媒体报道与匿名爆料的证据权重。',
          },
          {
            title: '时间线优先于结论',
            desc: '严格区分实际发生时间、首次发帖时间、媒体报道与官方回应时间。',
          },
        ].map(p => (
          <div key={p.title} className="rounded-2xl border border-[#F0F0F0] bg-[#FAFAFA] p-4">
            <h3 className="font-display text-[14px] font-semibold text-[#303030]">{p.title}</h3>
            <p className="mt-1 text-[12.5px] leading-[1.6] text-[#777777]">{p.desc}</p>
          </div>
        ))}
      </div>

      {/* 本地保存的任务记录 */}
      <section className="mt-8">
        <div className="mb-3 flex items-center justify-between">
          <h2 className="font-display text-[16px] font-semibold text-[#303030]">
            我的提交记录（{tasks.length}）
          </h2>
        </div>

        {tasks.length === 0 ? (
          <p className="rounded-2xl border border-dashed border-[#E5E5E5] bg-[#FAFAFA] px-4 py-8 text-center text-[13px] text-[#888888]">
            暂无分析记录。提交任意内容后，任务进度与结果会自动保存在这里。
          </p>
        ) : (
          <div className="divide-y divide-[#F3F3F3] overflow-hidden rounded-2xl border border-[#F0F0F0] bg-white">
            {tasks.map(task => (
              <div key={task.id} className="flex items-start justify-between gap-3 px-4 py-3.5">
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2 text-[11.5px]">
                    <span className="rounded-md bg-[#F4F4F5] px-2 py-0.5 font-medium text-[#555555]">
                      {MODE_LABEL[task.mode]}
                    </span>
                    <span
                      className={`font-semibold ${
                        task.status === 'completed'
                          ? 'text-[#1E7A50]'
                          : task.status === 'running'
                            ? 'text-[#F52F4F]'
                            : 'text-[#B85D0E]'
                      }`}
                    >
                      {task.status === 'completed'
                        ? '已完成'
                        : task.status === 'running'
                          ? '处理中'
                          : '待配置后端'}
                    </span>
                    <span className="text-[#999999] tabular-nums">
                      {formatShortTime(task.createdAt)}
                    </span>
                  </div>
                  <p className="mt-1 truncate text-[13.5px] font-medium text-[#303030]">
                    {task.inputPreview}
                  </p>
                  {task.message && (
                    <p className="mt-1 line-clamp-2 text-[12px] text-[#777777]">{task.message}</p>
                  )}
                </div>

                <div className="flex shrink-0 items-center gap-1">
                  {task.serverAnalysisId && (
                    <button
                      type="button"
                      onClick={() => onOpenEvent(`srv-${task.serverAnalysisId}`)}
                      className="rounded-full bg-[#FFF1F3] px-3 py-1.5 text-[12px] font-medium text-[#F52F4F]"
                    >
                      查看报告
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => onDeleteTask(task)}
                    className="inline-flex h-8 w-8 items-center justify-center rounded-full text-[#999999] hover:bg-[#F5F5F5] hover:text-[#303030]"
                    aria-label="删除记录"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
