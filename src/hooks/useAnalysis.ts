import { useCallback, useState } from 'react';
import type { AnalysisStageState, AnalysisTaskRecord, SubmissionMode } from '@/types/analysis';
import { getSavedTasks, removeTask, upsertTask } from '@/store/analysisStore';
import {
  createInitialStages,
  deleteServerAnalysis,
  submitAnalysisRequest,
  type AnalyzePayloadInput,
} from '@/services/analysisService';
import { nowIso } from '@/utils/date';

function buildPreview(mode: SubmissionMode, input: AnalyzePayloadInput): string {
  if (mode === 'url') return input.url?.trim() || '网页链接分析';
  if (mode === 'video') return input.videoMeta?.name || '本地视频核验';
  if (mode === 'image') return input.note?.trim() || '图片真实性核验';
  if (mode === 'document') return input.documentMeta?.name || '本地文档资料核验';
  return (input.text || '').trim().slice(0, 72) || '文本 / 聊天记录核验';
}

export function useAnalysis(onAfterComplete?: () => void) {
  const [tasks, setTasks] = useState<AnalysisTaskRecord[]>(() => getSavedTasks());
  const [submitting, setSubmitting] = useState(false);
  const [activeTask, setActiveTask] = useState<AnalysisTaskRecord | null>(null);

  const runAnalysis = useCallback(
    async (input: AnalyzePayloadInput) => {
      setSubmitting(true);
      const taskId = `task-${Date.now().toString(36)}`;
      let stages: AnalysisStageState[] = createInitialStages().map((s, idx) => ({
        ...s,
        status: idx === 0 ? 'done' : idx === 1 ? 'active' : 'pending',
      }));

      const initialRecord: AnalysisTaskRecord = {
        id: taskId,
        createdAt: nowIso(),
        mode: input.mode,
        inputPreview: buildPreview(input.mode, input),
        status: 'running',
        stages,
        meta: {
          fileName: input.videoMeta?.name || input.documentMeta?.name,
          fileSize: input.videoMeta?.sizeBytes || input.documentMeta?.sizeBytes,
          mimeType: input.videoMeta?.mimeType || input.documentMeta?.mimeType,
          duration: input.videoMeta?.durationSec,
          resolution:
            input.videoMeta && input.videoMeta.width > 0
              ? `${input.videoMeta.width}×${input.videoMeta.height}`
              : undefined,
          frames: input.frames,
          imageDataUrl: input.imageDataUrl,
        },
      };

      setActiveTask(initialRecord);
      setTasks(upsertTask(initialRecord));

      const advanceTo = (activeIdx: number) => {
        stages = stages.map((s, i) => ({
          ...s,
          status: i < activeIdx ? 'done' : i === activeIdx ? 'active' : 'pending',
        }));
        const next: AnalysisTaskRecord = { ...initialRecord, stages };
        setActiveTask(next);
        setTasks(upsertTask(next));
      };

      // 短暂展示真实的本地预处理阶段后，向真实后端 /api/v1/analyze 发起请求
      await new Promise(r => setTimeout(r, 220));
      advanceTo(2);

      const outcome = await submitAnalysisRequest(input);

      let finalStages: AnalysisStageState[];
      if (outcome.status === 'completed') {
        finalStages = stages.map(s => ({ ...s, status: 'done' }));
      } else {
        finalStages = stages.map((s, i) => ({
          ...s,
          status: i <= 1 ? 'done' : i === 2 ? 'error' : 'pending',
          detail: i === 2 ? outcome.message : undefined,
        }));
      }

      const finalRecord: AnalysisTaskRecord = {
        ...initialRecord,
        status: outcome.status,
        message: outcome.message,
        serverAnalysisId: outcome.serverAnalysisId,
        stages: finalStages,
      };
      setActiveTask(finalRecord);
      setTasks(upsertTask(finalRecord));
      setSubmitting(false);

      if (outcome.status === 'completed' && onAfterComplete) {
        onAfterComplete();
      }
      return finalRecord;
    },
    [onAfterComplete]
  );

  const deleteTask = useCallback(async (task: AnalysisTaskRecord) => {
    if (task.serverAnalysisId) {
      await deleteServerAnalysis(task.serverAnalysisId);
    }
    const next = removeTask(task.id);
    setTasks(next);
    setActiveTask(cur => (cur?.id === task.id ? null : cur));
  }, []);

  const clearActive = useCallback(() => setActiveTask(null), []);

  return { tasks, activeTask, submitting, runAnalysis, deleteTask, clearActive };
}
