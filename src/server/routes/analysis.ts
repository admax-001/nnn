import { Hono } from 'hono';
import { z } from 'zod';
import type { PeanutHonoEnv } from '../env';
import { errPayload, okPayload } from '../../shared/response';
import { logAdminAudit, requireAuth, requirePermission } from '../auth/security';
import { enqueueAnalysisJob, processAnalysisQueueMessage } from '../queue/jobs';
import { nowIso } from '../utils/security';

const createJobSchema = z.object({
  eventId: z.number().int().positive().nullable().optional(),
  contentId: z.number().int().positive().nullable().optional(),
  jobType: z
    .enum(['full_analysis', 'video_analysis', 'image_ocr', 'audio_transcribe', 'summary', 'timeline_extract', 'report_generate'])
    .default('full_analysis'),
  inputMode: z.enum(['url', 'video', 'image', 'document', 'text']).default('text'),
  inputRef: z.string().trim().min(1).max(12000),
  promptVersion: z.string().trim().max(30).default('v1.0'),
  idempotencyKey: z.string().trim().max(120).optional(),
});

const sectionSchema = z.object({
  title: z.string().trim().min(1).max(120).optional(),
  contentMd: z.string().max(40000),
  keyPointsText: z.string().max(4000).default(''),
  evidenceGapNote: z.string().max(2000).default(''),
  reviewStatus: z.enum(['draft', 'pending_review', 'approved', 'rejected']).optional(),
});

export const analysisRoutes = new Hono<PeanutHonoEnv>();

analysisRoutes.post('/jobs', requireAuth, async c => {
  const parsed = createJobSchema.safeParse(await c.req.json().catch(() => null));
  if (!parsed.success) {
    return c.json(errPayload('VALIDATION_ERROR', '分析任务参数无效。', c.get('requestId'), parsed.error.flatten()), 400);
  }
  const d = parsed.data;
  const user = c.get('user');

  // 幂等检查
  if (d.idempotencyKey) {
    const existing = await c.env.DB.prepare('SELECT * FROM analysis_jobs WHERE idempotency_key = ? LIMIT 1')
      .bind(d.idempotencyKey)
      .first();
    if (existing) {
      return c.json(okPayload({ ...existing, deduplicated: true }, c.get('requestId')));
    }
  }

  const jobId = `job-${crypto.randomUUID().slice(0, 12)}`;
  const now = nowIso();
  await c.env.DB.prepare(
    `INSERT INTO analysis_jobs
     (id, idempotency_key, event_id, content_id, submitted_by, job_type, input_mode, input_ref, prompt_version, status, progress, current_stage, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'queued', 5, 'queued', ?, ?)`
  )
    .bind(jobId, d.idempotencyKey || null, d.eventId ?? null, d.contentId ?? null, user?.id ?? null, d.jobType, d.inputMode, d.inputRef, d.promptVersion, now, now)
    .run();

  const enqueueRes = await enqueueAnalysisJob(c.env, {
    jobId,
    jobType: d.jobType,
    eventId: d.eventId ?? null,
    inputMode: d.inputMode,
    inputRef: d.inputRef,
    promptVersion: d.promptVersion,
  });

  // 无 Queue 绑定时（例如本地预览），不阻塞 HTTP 请求做耗时操作，仅诚实标记或后台轻处理
  if (!enqueueRes.queued) {
    const hasAi = Boolean(c.env.AI || c.env.GEMINI_API_KEY || c.env.GOOGLE_API_KEY);
    if (!hasAi) {
      await c.env.DB.prepare(
        `UPDATE analysis_jobs SET status = 'needs_config', current_stage = 'awaiting_ai_config', error_code = 'AI_NOT_CONFIGURED', error_message = '当前未绑定 Cloudflare Queues 或 AI 密钥，任务已安全入库等待后续执行。', updated_at = ? WHERE id = ?`
      ).bind(nowIso(), jobId).run();
    }
  }

  const job = await c.env.DB.prepare('SELECT * FROM analysis_jobs WHERE id = ?').bind(jobId).first();
  return c.json(okPayload({ job, dispatchMode: enqueueRes.mode }, c.get('requestId')), 202);
});

analysisRoutes.get('/jobs', requirePermission('analysis:manage'), async c => {
  const status = c.req.query('status') || '';
  const rows = status
    ? await c.env.DB.prepare('SELECT * FROM analysis_jobs WHERE status = ? ORDER BY created_at DESC LIMIT 100').bind(status).all()
    : await c.env.DB.prepare('SELECT * FROM analysis_jobs ORDER BY created_at DESC LIMIT 100').all();
  return c.json(okPayload({ items: rows.results || [] }, c.get('requestId')));
});

analysisRoutes.get('/jobs/:id', async c => {
  const id = c.req.param('id');
  const job = await c.env.DB.prepare('SELECT * FROM analysis_jobs WHERE id = ? LIMIT 1').bind(id).first();
  if (!job) return c.json(errPayload('NOT_FOUND', '任务不存在。', c.get('requestId')), 404);
  const logs = await c.env.DB.prepare('SELECT * FROM analysis_model_logs WHERE job_id = ? ORDER BY id DESC LIMIT 20').bind(id).all();
  return c.json(okPayload({ job, logs: logs.results || [] }, c.get('requestId')));
});

analysisRoutes.post('/jobs/:id/retry', requirePermission('analysis:manage'), async c => {
  const id = c.req.param('id');
  const job = await c.env.DB.prepare('SELECT * FROM analysis_jobs WHERE id = ? LIMIT 1').bind(id).first<Record<string, any>>();
  if (!job) return c.json(errPayload('NOT_FOUND', '任务不存在。', c.get('requestId')), 404);
  await c.env.DB.prepare(
    `UPDATE analysis_jobs SET status = 'queued', progress = 5, retry_count = retry_count + 1, error_code = '', error_message = '', updated_at = ? WHERE id = ?`
  ).bind(nowIso(), id).run();

  const msg = {
    jobId: id,
    jobType: job.job_type,
    eventId: job.event_id,
    inputMode: job.input_mode,
    inputRef: job.input_ref,
    promptVersion: job.prompt_version,
  };
  const res = await enqueueAnalysisJob(c.env, msg);
  if (!res.queued) {
    await processAnalysisQueueMessage(msg, c.env);
  }
  const updated = await c.env.DB.prepare('SELECT * FROM analysis_jobs WHERE id = ?').bind(id).first();
  return c.json(okPayload(updated, c.get('requestId')));
});

analysisRoutes.post('/jobs/:id/cancel', requirePermission('analysis:manage'), async c => {
  const id = c.req.param('id');
  await c.env.DB.prepare(
    "UPDATE analysis_jobs SET status = 'cancelled', current_stage = 'cancelled', updated_at = ? WHERE id = ? AND status IN ('queued', 'running', 'needs_config')"
  ).bind(nowIso(), id).run();
  const updated = await c.env.DB.prepare('SELECT * FROM analysis_jobs WHERE id = ?').bind(id).first();
  return c.json(okPayload(updated, c.get('requestId')));
});

analysisRoutes.get('/jobs/:id/report', async c => {
  const id = c.req.param('id');
  const report = await c.env.DB.prepare('SELECT * FROM analysis_reports WHERE job_id = ? AND deleted_at IS NULL LIMIT 1')
    .bind(id)
    .first<{ id: number }>();
  if (!report) return c.json(errPayload('NOT_FOUND', '尚未生成对应分析报告。', c.get('requestId')), 404);
  const sections = await c.env.DB.prepare('SELECT * FROM analysis_sections WHERE report_id = ? ORDER BY id ASC').bind(report.id).all();
  return c.json(okPayload({ report, sections: sections.results || [] }, c.get('requestId')));
});

// 三加一分析独立模块保存（第四部分 rumor_inference 强制标记 is_speculation=1）
analysisRoutes.put('/events/:eventId/sections/:moduleType', requirePermission('analysis:manage'), async c => {
  const eventId = Number(c.req.param('eventId'));
  const moduleType = c.req.param('moduleType');
  const allowedModules = ['official_policy', 'commercial_interest', 'public_justice', 'rumor_inference'];
  if (!allowedModules.includes(moduleType)) {
    return c.json(errPayload('VALIDATION_ERROR', '无效的三加一模块类型。', c.get('requestId')), 400);
  }
  const parsed = sectionSchema.safeParse(await c.req.json().catch(() => null));
  if (!parsed.success) return c.json(errPayload('VALIDATION_ERROR', '模块内容无效。', c.get('requestId')), 400);
  const d = parsed.data;
  const user = c.get('user');
  const now = nowIso();

  let report = await c.env.DB.prepare('SELECT id FROM analysis_reports WHERE event_id = ? AND deleted_at IS NULL ORDER BY id DESC LIMIT 1')
    .bind(eventId)
    .first<{ id: number }>();
  if (!report) {
    const evt = await c.env.DB.prepare('SELECT title FROM events WHERE id = ? LIMIT 1').bind(eventId).first<{ title: string }>();
    const ins = await c.env.DB.prepare(
      `INSERT INTO analysis_reports (event_id, title, summary, publish_status, created_at, updated_at)
       VALUES (?, ?, '', 'draft', ?, ?)`
    ).bind(eventId, `${evt?.title || `事件#${eventId}`} · 三+一分析报告`, now, now).run();
    report = { id: Number(ins.meta?.last_row_id || 0) };
  }

  const defaultTitles: Record<string, string> = {
    official_policy: '一、官方政策',
    commercial_interest: '二、商业逐利',
    public_justice: '三、民生公正',
    rumor_inference: '四、小道推断（推测，尚未证实）',
  };
  const isSpec = moduleType === 'rumor_inference' ? 1 : 0;

  await c.env.DB.prepare(
    `INSERT INTO analysis_sections (report_id, module_type, title, content_md, key_points_text, evidence_gap_note, is_speculation, review_status, updated_by, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
     ON CONFLICT(report_id, module_type) DO UPDATE SET
       title = excluded.title,
       content_md = excluded.content_md,
       key_points_text = excluded.key_points_text,
       evidence_gap_note = excluded.evidence_gap_note,
       is_speculation = excluded.is_speculation,
       review_status = excluded.review_status,
       updated_by = excluded.updated_by,
       updated_at = excluded.updated_at`
  )
    .bind(
      report.id,
      moduleType,
      d.title || defaultTitles[moduleType],
      d.contentMd,
      d.keyPointsText,
      d.evidenceGapNote,
      isSpec,
      d.reviewStatus || 'draft',
      user?.id ?? null,
      now
    )
    .run();

  await logAdminAudit(c.env, {
    actor: user,
    action: `analysis_section.save.${moduleType}`,
    targetType: 'analysis_report',
    targetId: report.id,
    afterSummary: `更新三+一模块 ${moduleType}`,
    requestId: c.get('requestId'),
    resultStatus: 'success',
  });

  const sections = await c.env.DB.prepare('SELECT * FROM analysis_sections WHERE report_id = ? ORDER BY id ASC').bind(report.id).all();
  return c.json(okPayload({ reportId: report.id, sections: sections.results || [] }, c.get('requestId')));
});
