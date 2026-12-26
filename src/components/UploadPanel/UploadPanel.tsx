import { useRef, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  FileText,
  Film,
  Image as ImageIcon,
  Link2,
  Loader2,
  MessageSquareText,
  Trash2,
  UploadCloud,
} from 'lucide-react';
import type { AnalysisTaskRecord, SubmissionMode } from '@/types/analysis';
import { useUpload } from '@/hooks/useUpload';
import type { AnalyzePayloadInput } from '@/services/analysisService';
import { formatFileSize } from '@/utils/date';

interface UploadPanelProps {
  submitting: boolean;
  activeTask: AnalysisTaskRecord | null;
  onSubmit: (input: AnalyzePayloadInput) => Promise<AnalysisTaskRecord>;
  onToast: (msg: string) => void;
}

const MODES: Array<{ key: SubmissionMode; label: string; icon: typeof Link2 }> = [
  { key: 'url', label: '链接分析', icon: Link2 },
  { key: 'video', label: '本地视频', icon: Film },
  { key: 'image', label: '图片核验', icon: ImageIcon },
  { key: 'document', label: '文档资料', icon: FileText },
  { key: 'text', label: '文本段子', icon: MessageSquareText },
];

export function UploadPanel({ submitting, activeTask, onSubmit, onToast }: UploadPanelProps) {
  const [mode, setMode] = useState<SubmissionMode>('url');
  const [url, setUrl] = useState('');
  const [text, setText] = useState('');
  const [note, setNote] = useState('');

  const videoInputRef = useRef<HTMLInputElement>(null);
  const imageInputRef = useRef<HTMLInputElement>(null);
  const docInputRef = useRef<HTMLInputElement>(null);

  const {
    videoData,
    imageData,
    docData,
    processing,
    error,
    setError,
    handleVideoFile,
    handleImageFile,
    handleDocumentFile,
    clearVideo,
    clearImage,
    clearDoc,
  } = useUpload();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (mode === 'url' && !url.trim()) {
      setError('请先粘贴需要分析的视频、新闻或帖子链接。');
      return;
    }
    if (mode === 'video' && !videoData && !note.trim()) {
      setError('请上传本地视频文件，或填写视频背景说明。');
      return;
    }
    if (mode === 'image' && !imageData && !note.trim()) {
      setError('请上传待核验图片，或补充说明。');
      return;
    }
    if (mode === 'document' && !docData && !text.trim()) {
      setError('请上传 PDF/TXT/DOCX 文档，或在下方粘贴关键段落。');
      return;
    }
    if (mode === 'text' && !text.trim()) {
      setError('请粘贴需要核查的文字、群聊记录或新闻摘录。');
      return;
    }

    const res = await onSubmit({
      mode,
      url: mode === 'url' ? url.trim() : undefined,
      text: mode === 'text' ? text.trim() : mode === 'document' ? text.trim() : undefined,
      note: note.trim() || undefined,
      imageDataUrl: mode === 'image' ? imageData?.dataUrl : undefined,
      frames: mode === 'video' ? videoData?.frames : undefined,
      videoMeta:
        mode === 'video' && videoData
          ? {
              name: videoData.name,
              sizeBytes: videoData.sizeBytes,
              durationSec: videoData.durationSec,
              width: videoData.width,
              height: videoData.height,
              mimeType: videoData.mimeType,
              timestamps: videoData.timestamps,
            }
          : undefined,
      documentMeta:
        mode === 'document' && docData
          ? {
              name: docData.name,
              sizeBytes: docData.sizeBytes,
              mimeType: docData.mimeType,
              previewText: docData.previewText,
            }
          : undefined,
    });

    if (res.status === 'completed') {
      onToast('分析完成并已保存至记录');
    } else {
      onToast('已记录本次提交，请查看当前接口提示');
    }
  };

  return (
    <div className="space-y-4">
      <form
        onSubmit={handleSubmit}
        className="overflow-hidden rounded-2xl border border-[#F0F0F0] bg-white peanut-shadow-soft"
      >
        <div className="no-scrollbar flex items-center gap-1 overflow-x-auto border-b border-[#F2F2F2] px-3 py-2.5">
          {MODES.map(m => {
            const Icon = m.icon;
            const active = mode === m.key;
            return (
              <button
                key={m.key}
                type="button"
                onClick={() => {
                  setMode(m.key);
                  setError(null);
                }}
                className={`inline-flex h-9 shrink-0 items-center gap-1.5 rounded-full px-3.5 text-[13px] transition-colors ${
                  active
                    ? 'bg-[#EFEFEF] font-semibold text-[#303030]'
                    : 'font-medium text-[#666666] hover:bg-[#F5F5F5] hover:text-[#303030]'
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                <span>{m.label}</span>
              </button>
            );
          })}
        </div>

        <div className="space-y-4 p-4 sm:p-5">
          {mode === 'url' && (
            <div>
              <label htmlFor="peanut-url" className="mb-1.5 block text-[13px] font-medium text-[#303030]">
                网页 / 短视频 / 新闻 / 社交媒体链接
              </label>
              <input
                id="peanut-url"
                type="url"
                value={url}
                onChange={e => setUrl(e.target.value)}
                placeholder="https://example.com/news-or-video-link"
                className="h-11 w-full rounded-xl border border-[#E5E5E5] bg-[#FAFAFA] px-3.5 text-[14px] text-[#303030] placeholder:text-[#999999] focus:border-[#F52F4F] focus:bg-white focus:outline-none"
              />
              <p className="mt-1.5 text-[12px] text-[#888888]">
                支持提交公开文章链接、视频页面或新闻链接，服务端会尝试提取元数据并交叉核查。
              </p>
            </div>
          )}

          {mode === 'video' && (
            <div>
              <input
                ref={videoInputRef}
                type="file"
                accept="video/*"
                hidden
                onChange={e => {
                  const file = e.target.files?.[0];
                  if (file) handleVideoFile(file);
                }}
              />
              {!videoData ? (
                <button
                  type="button"
                  onClick={() => videoInputRef.current?.click()}
                  className="flex w-full flex-col items-center justify-center rounded-2xl border border-dashed border-[#D8D8D8] bg-[#FAFAFA] px-4 py-8 text-center transition-colors hover:border-[#F52F4F] hover:bg-[#FFF9FA]"
                >
                  <UploadCloud className="h-7 w-7 text-[#F52F4F]" />
                  <span className="mt-2 text-[14px] font-medium text-[#303030]">
                    点击上传本地视频（MP4 / WebM / MOV）
                  </span>
                  <span className="mt-1 text-[12px] text-[#888888]">
                    浏览器本地自动读取时长、分辨率并截取最多 4 张关键帧
                  </span>
                </button>
              ) : (
                <div className="space-y-3 rounded-2xl border border-[#EFEFEF] bg-[#FAFAFA] p-3.5">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="truncate text-[13.5px] font-medium text-[#303030]">{videoData.name}</p>
                      <p className="text-[12px] text-[#888888] tabular-nums">
                        {formatFileSize(videoData.sizeBytes)} · {videoData.durationSec} 秒 ·{' '}
                        {videoData.width}×{videoData.height}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={clearVideo}
                      className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-[#888888] hover:bg-[#EAEAEA]"
                      aria-label="移除视频"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                  {videoData.frames.length > 0 && (
                    <div className="grid grid-cols-4 gap-2">
                      {videoData.frames.map((frame, i) => (
                        <img
                          key={i}
                          src={frame}
                          alt={`关键帧 ${i + 1}`}
                          className="aspect-video w-full rounded-lg object-cover border border-[#EAEAEA]"
                        />
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>
          )}

          {mode === 'image' && (
            <div>
              <input
                ref={imageInputRef}
                type="file"
                accept="image/*"
                hidden
                onChange={e => {
                  const file = e.target.files?.[0];
                  if (file) handleImageFile(file);
                }}
              />
              {!imageData ? (
                <button
                  type="button"
                  onClick={() => imageInputRef.current?.click()}
                  className="flex w-full flex-col items-center justify-center rounded-2xl border border-dashed border-[#D8D8D8] bg-[#FAFAFA] px-4 py-8 text-center transition-colors hover:border-[#F52F4F] hover:bg-[#FFF9FA]"
                >
                  <UploadCloud className="h-7 w-7 text-[#F52F4F]" />
                  <span className="mt-2 text-[14px] font-medium text-[#303030]">
                    点击上传截图、海报或网络图片
                  </span>
                  <span className="mt-1 text-[12px] text-[#888888]">
                    支持 PNG、JPG、WebP，上传前自动在本地压缩
                  </span>
                </button>
              ) : (
                <div className="flex items-center gap-3 rounded-2xl border border-[#EFEFEF] bg-[#FAFAFA] p-3">
                  <img
                    src={imageData.dataUrl}
                    alt="待核验图片预览"
                    className="h-20 w-24 shrink-0 rounded-xl object-cover border border-[#E5E5E5]"
                  />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-[13.5px] font-medium text-[#303030]">{imageData.name}</p>
                    <p className="text-[12px] text-[#888888]">{formatFileSize(imageData.sizeBytes)}</p>
                  </div>
                  <button
                    type="button"
                    onClick={clearImage}
                    className="inline-flex h-8 w-8 items-center justify-center rounded-full text-[#888888] hover:bg-[#EAEAEA]"
                    aria-label="移除图片"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              )}
            </div>
          )}

          {mode === 'document' && (
            <div className="space-y-3">
              <input
                ref={docInputRef}
                type="file"
                accept=".pdf,.txt,.doc,.docx,.md,.csv"
                hidden
                onChange={e => {
                  const file = e.target.files?.[0];
                  if (file) handleDocumentFile(file);
                }}
              />
              {!docData ? (
                <button
                  type="button"
                  onClick={() => docInputRef.current?.click()}
                  className="flex w-full flex-col items-center justify-center rounded-2xl border border-dashed border-[#D8D8D8] bg-[#FAFAFA] px-4 py-7 text-center transition-colors hover:border-[#F52F4F] hover:bg-[#FFF9FA]"
                >
                  <FileText className="h-7 w-7 text-[#F52F4F]" />
                  <span className="mt-2 text-[14px] font-medium text-[#303030]">
                    上传 PDF / TXT / DOCX 文章资料
                  </span>
                  <span className="mt-1 text-[12px] text-[#888888]">
                    TXT 与 Markdown 支持自动预览正文，其他格式可粘贴重点段落辅助核查
                  </span>
                </button>
              ) : (
                <div className="space-y-2 rounded-2xl border border-[#EFEFEF] bg-[#FAFAFA] p-3.5">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="truncate text-[13.5px] font-medium text-[#303030]">{docData.name}</p>
                      <p className="text-[12px] text-[#888888]">{formatFileSize(docData.sizeBytes)}</p>
                    </div>
                    <button
                      type="button"
                      onClick={clearDoc}
                      className="inline-flex h-8 w-8 items-center justify-center rounded-full text-[#888888] hover:bg-[#EAEAEA]"
                      aria-label="移除文档"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                  <p className="line-clamp-3 rounded-lg bg-white p-2.5 text-[12px] text-[#666666]">
                    {docData.previewText}
                  </p>
                </div>
              )}
              <textarea
                rows={3}
                value={text}
                onChange={e => setText(e.target.value)}
                placeholder="可选：粘贴文档中的关键结论或争议段落，便于逐条核查…"
                className="w-full rounded-xl border border-[#E5E5E5] bg-[#FAFAFA] px-3.5 py-2.5 text-[13.5px] text-[#303030] placeholder:text-[#999999] focus:border-[#F52F4F] focus:bg-white focus:outline-none"
              />
            </div>
          )}

          {mode === 'text' && (
            <div>
              <label htmlFor="peanut-text" className="mb-1.5 block text-[13px] font-medium text-[#303030]">
                复制粘贴文字、段子或聊天记录
              </label>
              <textarea
                id="peanut-text"
                rows={5}
                value={text}
                onChange={e => setText(e.target.value)}
                placeholder="把你看到的群聊通知、短视频文案、新闻摘录或争议评论粘贴到这里…"
                className="w-full rounded-xl border border-[#E5E5E5] bg-[#FAFAFA] px-3.5 py-3 text-[14px] leading-[1.6] text-[#303030] placeholder:text-[#999999] focus:border-[#F52F4F] focus:bg-white focus:outline-none"
              />
            </div>
          )}

          <div>
            <label htmlFor="peanut-note" className="mb-1.5 block text-[12.5px] font-medium text-[#666666]">
              补充背景 / 最早看到的平台（选填）
            </label>
            <input
              id="peanut-note"
              type="text"
              value={note}
              onChange={e => setNote(e.target.value)}
              placeholder="例如：朋友圈转发，原帖声称昨天下午发生…"
              className="h-10 w-full rounded-xl border border-[#EAEAEA] bg-[#FAFAFA] px-3.5 text-[13.5px] text-[#303030] placeholder:text-[#999999] focus:border-[#F52F4F] focus:bg-white focus:outline-none"
            />
          </div>

          {error && (
            <div className="flex items-start gap-2 rounded-xl bg-[#FEF2F2] px-3.5 py-2.5 text-[12.5px] text-[#B91C1C]">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          <div className="flex items-center justify-between gap-3 pt-1">
            <span className="text-[12px] text-[#888888]">
              真实提交连接至 <span className="font-mono text-[11px]">/api/v1/analyze</span>
            </span>
            <button
              type="submit"
              disabled={submitting || processing}
              className="inline-flex h-11 items-center justify-center gap-2 rounded-full bg-[#F52F4F] px-6 text-[14px] font-semibold text-white transition-colors hover:bg-[#DE2342] disabled:opacity-60"
            >
              {(submitting || processing) && <Loader2 className="h-4 w-4 animate-spin" />}
              <span>{processing ? '读取文件中…' : submitting ? '分析中…' : '开始核查分析'}</span>
            </button>
          </div>
        </div>
      </form>

      {/* 7 阶段真实任务进度 */}
      {activeTask && (
        <div className="rounded-2xl border border-[#F0F0F0] bg-white p-4 sm:p-5 peanut-shadow-soft">
          <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-[#F4F4F4]">
            <h3 className="font-display text-[15px] font-semibold text-[#303030]">
              分析任务进度
            </h3>
            <span
              className={`rounded-md px-2 py-0.5 text-[11.5px] font-semibold ${
                activeTask.status === 'completed'
                  ? 'bg-[#EEF8F2] text-[#1E7A50]'
                  : activeTask.status === 'running'
                    ? 'bg-[#FFF1F3] text-[#F52F4F]'
                    : 'bg-[#FFF6EB] text-[#B85D0E]'
              }`}
            >
              {activeTask.status === 'completed'
                ? '已完成'
                : activeTask.status === 'running'
                  ? '处理中'
                  : '需配置或连接后端'}
            </span>
          </div>

          <div className="mt-3.5 grid gap-2 sm:grid-cols-2">
            {activeTask.stages.map((st, idx) => (
              <div
                key={st.key}
                className={`flex items-center gap-2.5 rounded-xl px-3 py-2 text-[13px] ${
                  st.status === 'done'
                    ? 'bg-[#EEF8F2] text-[#1E7A50]'
                    : st.status === 'active'
                      ? 'bg-[#FFF1F3] text-[#F52F4F]'
                      : st.status === 'error'
                        ? 'bg-[#FFF6EB] text-[#B85D0E]'
                        : 'bg-[#F7F7F8] text-[#888888]'
                }`}
              >
                {st.status === 'done' ? (
                  <CheckCircle2 className="h-4 w-4 shrink-0" />
                ) : st.status === 'active' ? (
                  <Loader2 className="h-4 w-4 shrink-0 animate-spin" />
                ) : st.status === 'error' ? (
                  <AlertTriangle className="h-4 w-4 shrink-0" />
                ) : (
                  <span className="flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-white text-[10px] font-bold text-[#888888]">
                    {idx + 1}
                  </span>
                )}
                <span className="font-medium">{st.label}</span>
              </div>
            ))}
          </div>

          {activeTask.message && (
            <p className="mt-3 rounded-xl bg-[#FAFAFA] px-3.5 py-2.5 text-[12.5px] leading-[1.6] text-[#555555]">
              {activeTask.message}
            </p>
          )}
        </div>
      )}
    </div>
  );
}
