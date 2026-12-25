import { readStorage, writeStorage } from '@/utils/storage';
import type { AnalysisTaskRecord } from '@/types/analysis';

const KEY = 'peanut-analysis-tasks-v1';

export function getSavedTasks(): AnalysisTaskRecord[] {
  return readStorage<AnalysisTaskRecord[]>(KEY, []);
}

export function upsertTask(task: AnalysisTaskRecord): AnalysisTaskRecord[] {
  const cur = getSavedTasks();
  const idx = cur.findIndex(t => t.id === task.id);
  const next = idx >= 0 ? cur.map(t => (t.id === task.id ? task : t)) : [task, ...cur];
  const trimmed = next.slice(0, 30);
  writeStorage(KEY, trimmed);
  return trimmed;
}

export function removeTask(id: string): AnalysisTaskRecord[] {
  const next = getSavedTasks().filter(t => t.id !== id);
  writeStorage(KEY, next);
  return next;
}
