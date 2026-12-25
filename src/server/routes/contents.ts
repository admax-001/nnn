import { Hono } from 'hono';
import { z } from 'zod';
import type { PeanutHonoEnv } from '../env';
import { errPayload, okPayload } from '../../shared/response';
import { logAdminAudit, requirePermission } from '../auth/security';
import { extractDomain, nowIso, validateSafePublicUrl } from '../utils/security';

const contentSchema = z.object({
  eventId: z.number().int().positive().nullable().optional(),
  contentType: z.enum(['article', 'image', 'video', 'joke', 'tip', 'comment', 'submission']).default('article'),
  title: z.string().trim().min(1).max(200),
  bodyMd: z.string().max(50000).default(''),
  summary: z.string().trim().max(500).default(''),
  externalUrl: z.string().trim().max(1000).default(''),
  sourceId: z.number().int().positive().nullable().optional(),
  reviewStatus: z.enum(['pending', 'approved', 'hidden', 'rejected']).optional(),
  reviewNote: z.string().trim().max(300).optional(),
});

const sourceSchema = z.object({
  name: z.string().trim().min(1).max(160),
  url: z.string().trim().max(1000).default(''),
  sourceType: z.enum(['official', 'party', 'media', 'third_party', 'social', 'anonymous', 'ai_inference']).default('media'),
  summary: z.string().trim().max(1000).default(''),
  isIndependent: z.boolean().default(true),
  independentGroup: z.string().trim().max(80).default(''),
  repostOfSourceId: z.number().int().positive().nullable().optional(),
  credibilityLevel: z.enum(['high', 'medium', 'low', 'unknown']).default('medium'),
  publishedAt: z.string().trim().nullable().optional(),
  verifiedAt: z.string().trim().nullable().optional(),
  eventId: z.number().int().positive().nullable().optional(),
});

const evidenceSchema = z.object({
  eventId: z.number().int().positive().nullable().optional(),
  title: z.string().trim().min(1).max(200),
  description: z.string().trim().max(2000).default(''),
  evidenceType: z.enum(['image', 'video', 'document', 'screenshot', 'link', 'official_notice', 'text']).default('document'),
  mediaUrl: z.string().trim().max(1000).default(''),
  storageObjectId: z.string().trim().nullable().optional(),
  status: z.enum(['pending', 'verified', 'disputed', 'rejected', 'unavailable']).default('pending'),
  reviewNote: z.string().trim().max(500).default(''),
  sourceId: z.number().int().positive().nullable().optional(),
});

const claimSchema = z.object({
  eventId: z.number().int().positive(),
  claimText: z.string().trim().min(1).max(600),
  verdict: z
    .enum(['supported', 'official_confirmed', 'partially_true', 'insufficient_evidence', 'conflicting', 'refuted', 'unverified'])
    .default('unverified'),
  analysisSummary: z.string().trim().max(2000).default(''),
  conclusion: z.string().trim().max(600).default(''),
  reason: z.string().trim().max(300).default(''),
});

export const coreDomainRoutes = new Hono<PeanutHonoEnv>();

// ---------- Contents ----------
coreDomainRoutes.get('/contents', async c => {
  const type = c.req.query('type') || '';
  const status = c.req.query('status') || '';
  const where = ['deleted_at IS NULL'];
  const params: unknown[] = [];
  if (type) { where.push('content_type = ?'); params.push(type); }
  if (status) { where.push('review_status = ?'); params.push(status); }
  const rows = await c.env.DB.prepare(
    `SELECT * FROM contents WHERE ${where.join(' AND ')} ORDER BY id DESC LIMIT 50`
  ).bind(...params).all();
  return c.json(okPayload({ items: rows.results || [] }, c.get('requestId')));
});

coreDomainRoutes.get('/contents/:id', async c => {
  const id = Number(c.req.param('id'));
  const row = await c.env.DB.prepare('SELECT * FROM contents WHERE id = ? AND deleted_at IS NULL').bind(id).first();
  if (!row) return c.json(errPayload('NOT_FOUND', '未找到内容。', c.get('requestId')), 404);
  return c.json(okPayload(row, c.get('requestId')));
});

coreDomainRoutes.post('/contents', requirePermission('contents:write'), async c => {
  const parsed = contentSchema.safeParse(await c.req.json().catch(() => null));
  if (!parsed.success) return c.json(errPayload('VALIDATION_ERROR', '内容参数无效。', c.get('requestId')), 400);
  const d = parsed.data;
  if (d.externalUrl && !validateSafePublicUrl(d.externalUrl)) {
    return c.json(errPayload('UNSAFE_URL', '外部链接仅允许公网 HTTP/HTTPS 地址。', c.get('requestId')), 400);
  }
  const user = c.get('user');
  const now = nowIso();
  const ins = await c.env.DB.prepare(
    `INSERT INTO contents (event_id, content_type, title, body_md, summary, external_url, review_status, author_id, source_id, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  )
    .bind(d.eventId ?? null, d.contentType, d.title, d.bodyMd, d.summary, d.externalUrl, d.reviewStatus || 'pending', user?.id ?? null, d.sourceId ?? null, now, now)
    .run();
  const id = Number(ins.meta?.last_row_id || 0);
  await logAdminAudit(c.env, { actor: user, action: 'contents.create', targetType: 'content', targetId: id, afterSummary: d.title, requestId: c.get('requestId'), resultStatus: 'success' });
  const created = await c.env.DB.prepare('SELECT * FROM contents WHERE id = ?').bind(id).first();
  return c.json(okPayload(created, c.get('requestId')), 201);
});

coreDomainRoutes.patch('/contents/:id', requirePermission('contents:write'), async c => {
  const id = Number(c.req.param('id'));
  const existing = await c.env.DB.prepare('SELECT * FROM contents WHERE id = ? LIMIT 1').bind(id).first<Record<string, any>>();
  if (!existing) return c.json(errPayload('NOT_FOUND', '未找到内容。', c.get('requestId')), 404);
  const parsed = contentSchema.partial().safeParse(await c.req.json().catch(() => null));
  if (!parsed.success) return c.json(errPayload('VALIDATION_ERROR', '参数无效。', c.get('requestId')), 400);
  const d = parsed.data;
  await c.env.DB.prepare(
    `UPDATE contents SET event_id = ?, content_type = ?, title = ?, body_md = ?, summary = ?, external_url = ?, review_status = ?, review_note = ?, reviewer_id = ?, updated_at = ? WHERE id = ?`
  )
    .bind(
      d.eventId !== undefined ? d.eventId : existing.event_id,
      d.contentType ?? existing.content_type,
      d.title ?? existing.title,
      d.bodyMd ?? existing.body_md,
      d.summary ?? existing.summary,
      d.externalUrl ?? existing.external_url,
      d.reviewStatus ?? existing.review_status,
      d.reviewNote ?? existing.review_note,
      c.get('user')?.id ?? existing.reviewer_id,
      nowIso(),
      id
    )
    .run();
  const updated = await c.env.DB.prepare('SELECT * FROM contents WHERE id = ?').bind(id).first();
  return c.json(okPayload(updated, c.get('requestId')));
});

coreDomainRoutes.delete('/contents/:id', requirePermission('contents:write'), async c => {
  const id = Number(c.req.param('id'));
  await c.env.DB.prepare('UPDATE contents SET deleted_at = ? WHERE id = ?').bind(nowIso(), id).run();
  return c.json(okPayload({ id, deleted: true }, c.get('requestId')));
});

// ---------- Sources ----------
coreDomainRoutes.get('/sources', async c => {
  const rows = await c.env.DB.prepare('SELECT * FROM sources WHERE deleted_at IS NULL ORDER BY id DESC LIMIT 100').all();
  const items = rows.results || [];
  const groups = new Set(items.map((r: any) => r.independent_group || r.domain || String(r.id)));
  return c.json(okPayload({ items, independentGroupCount: groups.size }, c.get('requestId')));
});

coreDomainRoutes.get('/sources/:id', async c => {
  const id = Number(c.req.param('id'));
  const row = await c.env.DB.prepare('SELECT * FROM sources WHERE id = ? AND deleted_at IS NULL').bind(id).first();
  if (!row) return c.json(errPayload('NOT_FOUND', '未找到该来源。', c.get('requestId')), 404);
  return c.json(okPayload(row, c.get('requestId')));
});

coreDomainRoutes.post('/sources', requirePermission('sources:write'), async c => {
  const parsed = sourceSchema.safeParse(await c.req.json().catch(() => null));
  if (!parsed.success) return c.json(errPayload('VALIDATION_ERROR', '来源参数无效。', c.get('requestId')), 400);
  const d = parsed.data;
  if (d.url && !validateSafePublicUrl(d.url)) {
    return c.json(errPayload('UNSAFE_URL', '来源 URL 必须为合法的公网 HTTP/HTTPS 地址。', c.get('requestId')), 400);
  }
  // 转载来源不得标记为独立来源
  const isIndep = d.repostOfSourceId ? 0 : d.isIndependent ? 1 : 0;
  const domain = d.url ? extractDomain(d.url) : '';
  const groupKey = d.independentGroup || (d.repostOfSourceId ? `repost-${d.repostOfSourceId}` : domain || d.name);
  const now = nowIso();
  const ins = await c.env.DB.prepare(
    `INSERT INTO sources (name, url, domain, source_type, summary, is_independent, independent_group, repost_of_source_id, credibility_level, published_at, collected_at, verified_at, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  )
    .bind(d.name, d.url, domain, d.sourceType, d.summary, isIndep, groupKey, d.repostOfSourceId ?? null, d.credibilityLevel, d.publishedAt || null, now, d.verifiedAt || null, now, now)
    .run();
  const sourceId = Number(ins.meta?.last_row_id || 0);
  if (d.eventId && sourceId) {
    await c.env.DB.prepare(
      "INSERT OR IGNORE INTO source_relations (source_id, target_type, target_id) VALUES (?, 'event', ?)"
    ).bind(sourceId, d.eventId).run();
    await c.env.DB.prepare(
      `UPDATE events SET source_count = (SELECT COUNT(DISTINCT s.independent_group) FROM sources s INNER JOIN source_relations sr ON sr.source_id = s.id WHERE sr.target_type = 'event' AND sr.target_id = ? AND s.deleted_at IS NULL) WHERE id = ?`
    ).bind(d.eventId, d.eventId).run();
  }
  const created = await c.env.DB.prepare('SELECT * FROM sources WHERE id = ?').bind(sourceId).first();
  return c.json(okPayload(created, c.get('requestId')), 201);
});

coreDomainRoutes.patch('/sources/:id', requirePermission('sources:write'), async c => {
  const id = Number(c.req.param('id'));
  const existing = await c.env.DB.prepare('SELECT * FROM sources WHERE id = ?').bind(id).first<Record<string, any>>();
  if (!existing) return c.json(errPayload('NOT_FOUND', '来源不存在。', c.get('requestId')), 404);
  const parsed = sourceSchema.partial().safeParse(await c.req.json().catch(() => null));
  if (!parsed.success) return c.json(errPayload('VALIDATION_ERROR', '参数无效。', c.get('requestId')), 400);
  const d = parsed.data;
  const repostId = d.repostOfSourceId !== undefined ? d.repostOfSourceId : existing.repost_of_source_id;
  const isIndep = repostId ? 0 : (d.isIndependent !== undefined ? (d.isIndependent ? 1 : 0) : existing.is_independent);
  await c.env.DB.prepare(
    `UPDATE sources SET name = ?, url = ?, source_type = ?, summary = ?, is_independent = ?, independent_group = ?, repost_of_source_id = ?, credibility_level = ?, verified_at = ?, updated_at = ? WHERE id = ?`
  )
    .bind(
      d.name ?? existing.name,
      d.url ?? existing.url,
      d.sourceType ?? existing.source_type,
      d.summary ?? existing.summary,
      isIndep,
      d.independentGroup ?? existing.independent_group,
      repostId,
      d.credibilityLevel ?? existing.credibility_level,
      d.verifiedAt !== undefined ? d.verifiedAt : existing.verified_at,
      nowIso(),
      id
    )
    .run();
  const updated = await c.env.DB.prepare('SELECT * FROM sources WHERE id = ?').bind(id).first();
  return c.json(okPayload(updated, c.get('requestId')));
});

// ---------- Evidence ----------
coreDomainRoutes.get('/evidence', async c => {
  const eventId = c.req.query('eventId');
  const status = c.req.query('status');
  const where = ['deleted_at IS NULL'];
  const params: unknown[] = [];
  if (eventId) { where.push('event_id = ?'); params.push(Number(eventId)); }
  if (status) { where.push('status = ?'); params.push(status); }
  const rows = await c.env.DB.prepare(`SELECT * FROM evidence WHERE ${where.join(' AND ')} ORDER BY id DESC LIMIT 100`).bind(...params).all();
  return c.json(okPayload({ items: rows.results || [] }, c.get('requestId')));
});

coreDomainRoutes.get('/evidence/:id', async c => {
  const id = Number(c.req.param('id'));
  const row = await c.env.DB.prepare('SELECT * FROM evidence WHERE id = ? AND deleted_at IS NULL').bind(id).first();
  if (!row) return c.json(errPayload('NOT_FOUND', '证据不存在。', c.get('requestId')), 404);
  return c.json(okPayload(row, c.get('requestId')));
});

coreDomainRoutes.post('/evidence', requirePermission('evidence:write'), async c => {
  const parsed = evidenceSchema.safeParse(await c.req.json().catch(() => null));
  if (!parsed.success) return c.json(errPayload('VALIDATION_ERROR', '证据参数无效。', c.get('requestId')), 400);
  const d = parsed.data;
  if (d.mediaUrl && !validateSafePublicUrl(d.mediaUrl)) {
    return c.json(errPayload('UNSAFE_URL', '证据链接必须是合法的 HTTP/HTTPS 地址。', c.get('requestId')), 400);
  }
  const user = c.get('user');
  const now = nowIso();
  const ins = await c.env.DB.prepare(
    `INSERT INTO evidence (event_id, title, description, evidence_type, media_url, storage_object_id, status, reviewer_id, review_note, reviewed_at, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  )
    .bind(
      d.eventId ?? null,
      d.title,
      d.description,
      d.evidenceType,
      d.mediaUrl,
      d.storageObjectId ?? null,
      d.status,
      d.status !== 'pending' ? (user?.id ?? null) : null,
      d.reviewNote,
      d.status !== 'pending' ? now : null,
      now,
      now
    )
    .run();
  const id = Number(ins.meta?.last_row_id || 0);
  if (d.sourceId && id) {
    await c.env.DB.prepare('INSERT OR IGNORE INTO evidence_sources (evidence_id, source_id) VALUES (?, ?)').bind(id, d.sourceId).run();
  }
  const row = await c.env.DB.prepare('SELECT * FROM evidence WHERE id = ?').bind(id).first();
  return c.json(okPayload(row, c.get('requestId')), 201);
});

coreDomainRoutes.patch('/evidence/:id', requirePermission('evidence:write'), async c => {
  const id = Number(c.req.param('id'));
  const existing = await c.env.DB.prepare('SELECT * FROM evidence WHERE id = ?').bind(id).first<Record<string, any>>();
  if (!existing) return c.json(errPayload('NOT_FOUND', '证据不存在。', c.get('requestId')), 404);
  const parsed = evidenceSchema.partial().safeParse(await c.req.json().catch(() => null));
  if (!parsed.success) return c.json(errPayload('VALIDATION_ERROR', '参数无效。', c.get('requestId')), 400);
  const d = parsed.data;
  const user = c.get('user');
  const nextStatus = d.status ?? existing.status;
  await c.env.DB.prepare(
    `UPDATE evidence SET title = ?, description = ?, status = ?, review_note = ?, reviewer_id = ?, reviewed_at = ?, updated_at = ? WHERE id = ?`
  )
    .bind(d.title ?? existing.title, d.description ?? existing.description, nextStatus, d.reviewNote ?? existing.review_note, user?.id ?? existing.reviewer_id, nowIso(), nowIso(), id)
    .run();
  await c.env.DB.prepare(
    `INSERT INTO verification_history (target_type, target_id, previous_status, new_status, actor_id, note) VALUES ('evidence', ?, ?, ?, ?, ?)`
  ).bind(id, existing.status, nextStatus, user?.id ?? null, d.reviewNote || '').run();
  const updated = await c.env.DB.prepare('SELECT * FROM evidence WHERE id = ?').bind(id).first();
  return c.json(okPayload(updated, c.get('requestId')));
});

coreDomainRoutes.delete('/evidence/:id', requirePermission('evidence:write'), async c => {
  const id = Number(c.req.param('id'));
  await c.env.DB.prepare('UPDATE evidence SET deleted_at = ? WHERE id = ?').bind(nowIso(), id).run();
  return c.json(okPayload({ id, deleted: true }, c.get('requestId')));
});

// ---------- Claims ----------
coreDomainRoutes.get('/claims', async c => {
  const eventId = c.req.query('eventId');
  const rows = eventId
    ? await c.env.DB.prepare('SELECT * FROM claims WHERE event_id = ? AND deleted_at IS NULL ORDER BY id DESC').bind(Number(eventId)).all()
    : await c.env.DB.prepare('SELECT * FROM claims WHERE deleted_at IS NULL ORDER BY id DESC LIMIT 100').all();
  return c.json(okPayload({ items: rows.results || [] }, c.get('requestId')));
});

coreDomainRoutes.get('/claims/:id', async c => {
  const id = Number(c.req.param('id'));
  const row = await c.env.DB.prepare('SELECT * FROM claims WHERE id = ? AND deleted_at IS NULL').bind(id).first();
  if (!row) return c.json(errPayload('NOT_FOUND', '核查说法不存在。', c.get('requestId')), 404);
  return c.json(okPayload(row, c.get('requestId')));
});

coreDomainRoutes.post('/claims', requirePermission('claims:review'), async c => {
  const parsed = claimSchema.safeParse(await c.req.json().catch(() => null));
  if (!parsed.success) return c.json(errPayload('VALIDATION_ERROR', '核查说法参数无效。', c.get('requestId')), 400);
  const d = parsed.data;
  const user = c.get('user');
  const now = nowIso();
  const ins = await c.env.DB.prepare(
    `INSERT INTO claims (event_id, claim_text, verdict, analysis_summary, conclusion, reviewer_id, reviewed_at, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
  ).bind(d.eventId, d.claimText, d.verdict, d.analysisSummary, d.conclusion, user?.id ?? null, now, now, now).run();
  const id = Number(ins.meta?.last_row_id || 0);
  const created = await c.env.DB.prepare('SELECT * FROM claims WHERE id = ?').bind(id).first();
  return c.json(okPayload(created, c.get('requestId')), 201);
});

coreDomainRoutes.patch('/claims/:id', requirePermission('claims:review'), async c => {
  const id = Number(c.req.param('id'));
  const existing = await c.env.DB.prepare('SELECT * FROM claims WHERE id = ?').bind(id).first<Record<string, any>>();
  if (!existing) return c.json(errPayload('NOT_FOUND', '核查说法不存在。', c.get('requestId')), 404);
  const parsed = claimSchema.partial().safeParse(await c.req.json().catch(() => null));
  if (!parsed.success) return c.json(errPayload('VALIDATION_ERROR', '参数无效。', c.get('requestId')), 400);
  const d = parsed.data;
  const user = c.get('user');
  const nextVerdict = d.verdict ?? existing.verdict;
  await c.env.DB.prepare(
    `UPDATE claims SET claim_text = ?, verdict = ?, analysis_summary = ?, conclusion = ?, reviewer_id = ?, reviewed_at = ?, updated_at = ? WHERE id = ?`
  ).bind(d.claimText ?? existing.claim_text, nextVerdict, d.analysisSummary ?? existing.analysis_summary, d.conclusion ?? existing.conclusion, user?.id ?? existing.reviewer_id, nowIso(), nowIso(), id).run();
  await c.env.DB.prepare(
    `INSERT INTO claim_reviews (claim_id, reviewer_id, previous_verdict, new_verdict, reason) VALUES (?, ?, ?, ?, ?)`
  ).bind(id, user?.id ?? null, existing.verdict, nextVerdict, d.reason || '').run();
  const updated = await c.env.DB.prepare('SELECT * FROM claims WHERE id = ?').bind(id).first();
  return c.json(okPayload(updated, c.get('requestId')));
});
