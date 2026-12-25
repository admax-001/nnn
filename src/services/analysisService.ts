import type { AnalysisStageState, SubmissionMode } from '@/types/analysis';
import { PEANUT_API_ENDPOINTS } from '@/services/eventService';

export const SEVEN_STAGES: Array<{ key: string; label: string }> = [
  { key: 'upload', label: '内容接收完成' },
  { key: 'extract', label: '内容提取中' },
  { key: 'source', label: '来源识别中' },
  { key: 'verify', label: '事实核查中' },
  { key: 'timeline', label: '时间轴构建中' },
  { key: 'multi', label: '多角度分析中' },
  { key: 'done', label: '报告生成完成' },
];

export function createInitialStages(): AnalysisStageState[] {
  return SEVEN_STAGES.map((s, idx) => ({
    key: s.key,
    label: s.label,
    status: idx === 0 ? 'active' : 'pending',
  }));
}

export interface AnalyzePayloadInput {
  mode: SubmissionMode;
  url?: string;
  text?: string;
  note?: string;
  imageDataUrl?: string;
  frames?: string[];
  videoMeta?: {
    name: string;
    sizeBytes: number;
    durationSec: number;
    width: number;
    height: number;
    mimeType: string;
    timestamps: number[];
  };
  documentMeta?: {
    name: string;
    sizeBytes: number;
    mimeType: string;
    previewText?: string;
  };
}

export interface AnalyzeOutcome {
  ok: boolean;
  status: 'completed' | 'needs_backend' | 'failed';
  message: string;
  serverAnalysisId?: number;
  title?: string;
  summary?: string;
}

export async function submitAnalysisRequest(
  input: AnalyzePayloadInput
): Promise<AnalyzeOutcome> {
  const apiMode: 'url' | 'video' | 'image' | 'text' =
    input.mode === 'document' ? 'text' : input.mode;

  const combinedTextParts: string[] = [];
  if (input.documentMeta) {
    combinedTextParts.push(
      `[上传文档] 文件名：${input.documentMeta.name}，大小：${input.documentMeta.sizeBytes} 字节，类型：${input.documentMeta.mimeType || '未知'}`
    );
    if (input.documentMeta.previewText) {
      combinedTextParts.push(input.documentMeta.previewText);
    }
  }
  if (input.text?.trim()) combinedTextParts.push(input.text.trim());
  if (input.note?.trim()) combinedTextParts.push(`补充说明：${input.note.trim()}`);

  const body = {
    mode: apiMode,
    contentType:
      input.mode === 'video'
        ? 'video'
        : input.mode === 'image'
          ? 'image'
          : input.mode === 'text' || input.mode === 'document'
            ? 'article'
            : 'auto',
    url: input.url?.trim() || '',
    text: combinedTextParts.join('\n\n'),
    videoMeta: input.videoMeta,
    frames: input.frames,
    imageDataUrl: input.imageDataUrl,
  };

  try {
    const res = await fetch(PEANUT_API_ENDPOINTS.analyze, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify(body),
    });
    let payload: any = null;
    try {
      payload = await res.json();
    } catch {
      payload = null;
    }

    if (res.ok && payload?.data) {
      const id = Number(payload.data.id || 0) || undefined;
      return {
        ok: true,
        status: 'completed',
        serverAnalysisId: id,
        title: payload.data.result?.title,
        summary: payload.data.result?.summary,
        message: '真实后端分析已完成并保存至核查归档。',
      };
    }

    if (res.status === 503) {
      const hasFetchedMeta = Boolean(payload?.data?.fetchedMeta?.title);
      const extra = hasFetchedMeta
        ? `（已抓到网页标题：${payload.data.fetchedMeta.title}）`
        : '';
      return {
        ok: false,
        status: 'needs_backend',
        message:
          (payload?.message ||
            '当前服务端尚未配置实时核查模型密钥，无法直接完成自动核验。') + extra,
      };
    }

    return {
      ok: false,
      status: 'failed',
      message: payload?.message || `分析请求失败（HTTP ${res.status}），请稍后再试。`,
    };
  } catch {
    return {
      ok: false,
      status: 'needs_backend',
      message: '未能连接到分析接口，当前仅保存本次提交记录与本地提取信息，未执行虚构核验。',
    };
  }
}

export async function deleteServerAnalysis(id: number): Promise<boolean> {
  try {
    const res = await fetch(PEANUT_API_ENDPOINTS.analysisDetail(id), {
      method: 'DELETE',
      headers: { Accept: 'application/json' },
    });
    return res.ok;
  } catch {
    return false;
  }
}
