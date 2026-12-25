import { Hono } from 'hono';
import { z } from 'zod';
import type { PeanutHonoEnv } from '../env';
import { errPayload, okPayload } from '../../shared/response';
import { logAdminAudit, requirePermission } from '../auth/security';
import { bumpFeedVersion, CACHE_KEYS, kvDelete, kvGetJson, kvSetJson } from '../cache/kv';
import { nowIso, slugify } from '../utils/security';

const eventBodySchema = z.object({
  title: z.string().trim().min(2).max(200),
  summary: z.string().trim().max(600).default(''),
  overviewMd: z.string().max(50000).default(''),
  coverUrl: z.string().trim().max(1000).default(''),
  categoryId: z.number().int().positive().nullable().optional(),
  categoryName: z.string().trim().optional(),
  lifecycleStatus: z
    .enum(['draft', 'pending_review', 'tracking', 'verified', 'published', 'unpublished', 'archived'])
    .optional(),
  truthStatus: z.string().trim().max(40).optional(),
  isPinned: z.boolean().optional(),
  isRecommended: z.boolean().optional(),
  isHotGossip: z.boolean().optional(),
  heatScore: z.number().int().min(0).max(100).optional(),
  completenessScore: z.number().int().min(0).max(100).optional(),
  tags: z.array(z.string().trim().min(1).max(24)).max(10).optional(),
  firstPublicAt: z.string().trim().nullable().optional(),
  changeNote: z.string().trim().max(200).optional(),
});

const timelineNodeSchema = z.object({
  stageLabel: z.string().trim().min(1).max(120),
  description: z.string().trim().max(2000).default(''),
  timeKind: z.enum(['occurred', 'published', 'media_reported', 'official_response', 'unknown']).default('unknown'),
  occurredAt: z.string().trim().nullable().optional(),
  publicPublishedAt: z.string().trim().nullable().optional(),
  verifiedAt: z.string().trim().nullable().optional(),
  credibility: z.enum(['high', 'medium', 'pending']).default('pending'),
  sourceId: z.number().int().positive().nullable().optional(),
  evidenceId: z.number().int().positive().nullable().optional(),
  sortOrder: z.number().int().min(0).max(10000).default(0),
  revisionReason: z.string().trim().max(300).default(''),
});

export const eventsRoutes = new Hono<PeanutHonoEnv>();

eventsRoutes.get('/event-categories', async c => {
  const cached = await kvGetJson<unknown[]>(c.env.CACHE_KV, CACHE_KEYS.categories);
  if (cached) return c.json(okPayload({ items: cached, cached: true }, c.get('requestId')));

  const res = await c.env.DB.prepare(
    'SELECT id, slug, name, description, sort_order AS sortOrder, enabled FROM event_categories ORDER BY sort_order ASC'
  ).all();
  const items = res.results || [];
  await kvSetJson(c.env.CACHE_KV, CACHE_KEYS.categories, items, 300);
  return c.json(okPayload({ items, cached: false }, c.get('requestId')));
});

eventsRoutes.get('/events', async c => {
  const page = Math.max(1, Number(c.req.query('page') || 1));
  const pageSize = Math.min(50, Math.max(1, Number(c.req.query('pageSize') || 20)));
  const offset = (page - 1) * pageSize;
  const search = (c.req.query('q') || '').trim();
  const status = (c.req.query('status') || '').trim();
  const category = (c.req.query('category') || '').trim();
  const includeDeleted = c.req.query('includeDeleted') === 'true' && Boolean(c.get('user')?.roles?.some(r => r === 'admin' || r === 'super_admin'));
  const sort = c.req.query('sort') || 'latest';

  const where: string[] = [];
  const params: unknown[] = [];

  if (!includeDeleted) where.push('e.deleted_at IS NULL');
  if (status) {
    where.push('e.lifecycle_status = ?');
    params.push(status);
  }
  if (category && category !== '推荐' && category !== '全部') {
    if (category === '正在吃瓜') {
      where.push('e.is_hot_gossip = 1');
    } else {
      where.push('(c.name = ? OR c.slug = ?)');
      params.push(category, category);
    }
  }
  if (search) {
    where.push('(e.title LIKE ? OR e.summary LIKE ?)');
    params.push(`%${search}%`, `%${search}%`);
  }

  const whereSql = where.length ? `WHERE ${where.join(' AND ')}` : '';
  const orderSql =
    sort === 'heat'
      ? 'ORDER BY e.is_pinned DESC, e.heat_score DESC, e.updated_at DESC'
      : 'ORDER BY e.is_pinned DESC, e.updated_at DESC';

  const countRow = await c.env.DB.prepare(
    `SELECT COUNT(*) AS total FROM events e LEFT JOIN event_categories c ON c.id = e.category_id ${whereSql}`
  )
    .bind(...params)
    .first<{ total: number }>();

  const rows = await c.env.DB.prepare(
    `SELECT e.*, c.name AS category_name, c.slug AS category_slug
     FROM events e
     LEFT JOIN event_categories c ON c.id = e.category_id
     ${whereSql}
     ${orderSql}
     LIMIT ? OFFSET ?`
  )
    .bind(...params, pageSize, offset)
    .all();

  const total = Number(countRow?.total || 0);
  return c.json(
    okPayload(
      {
        items: rows.results || [],
        page,
        pageSize,
        total,
        totalPages: Math.max(1, Math.ceil(total / pageSize)),
      },
      c.get('requestId')
    )
  );
});

eventsRoutes.get('/events/:id', async c => {
  const id = Number(c.req.param('id'));
  if (!Number.isSafeInteger(id) || id < 1) {
    return c.json(errPayload('INVALID_ID', '事件 ID 无效。', c.get('requestId')), 400);
  }
  const event = await c.env.DB.prepare(
    `SELECT e.*, c.name AS category_name, c.slug AS category_slug
     FROM events e
     LEFT JOIN event_categories c ON c.id = e.category_id
     WHERE e.id = ? LIMIT 1`
  )
    .bind(id)
    .first();
  if (!event) {
    return c.json(errPayload('NOT_FOUND', '未找到该事件。', c.get('requestId')), 404);
  }

  const [timelineRes, evidenceRes, claimsRes, sourcesRes, tagsRes, versionsRes, reportsRes] = await Promise.all([
    c.env.DB.prepare(
      `SELECT t.*, s.name AS source_name, s.url AS source_url
       FROM event_timeline t
       LEFT JOIN sources s ON s.id = t.source_id
       WHERE t.event_id = ? AND t.deleted_at IS NULL
       ORDER BY t.sort_order ASC, COALESCE(t.occurred_at, t.public_published_at, t.collected_at) ASC`
    ).bind(id).all(),
    c.env.DB.prepare('SELECT * FROM evidence WHERE event_id = ? AND deleted_at IS NULL ORDER BY id DESC').bind(id).all(),
    c.env.DB.prepare('SELECT * FROM claims WHERE event_id = ? AND deleted_at IS NULL ORDER BY id DESC').bind(id).all(),
    c.env.DB.prepare(
      `SELECT s.* FROM sources s
       INNER JOIN source_relations sr ON sr.source_id = s.id
       WHERE sr.target_type = 'event' AND sr.target_id = ? AND s.deleted_at IS NULL`
    ).bind(id).all(),
    c.env.DB.prepare(
      `SELECT t.id, t.slug, t.name FROM event_tags t
       INNER JOIN event_tag_relations r ON r.tag_id = t.id
       WHERE r.event_id = ?`
    ).bind(id).all(),
    c.env.DB.prepare(
      'SELECT id, version_no, title, lifecycle_status, truth_status, change_note, created_at FROM event_versions WHERE event_id = ? ORDER BY version_no DESC LIMIT 20'
    ).bind(id).all(),
    c.env.DB.prepare(
      'SELECT * FROM analysis_reports WHERE event_id = ? AND deleted_at IS NULL ORDER BY id DESC LIMIT 5'
    ).bind(id).all(),
  ]);

  let sections: unknown[] = [];
  const primaryReport = (reportsRes.results || [])[0] as { id?: number } | undefined;
  if (primaryReport?.id) {
    const secRes = await c.env.DB.prepare(
      'SELECT * FROM analysis_sections WHERE report_id = ? ORDER BY id ASC'
    ).bind(primaryReport.id).all();
    sections = secRes.results || [];
  }

  return c.json(
    okPayload(
      {
        event,
        tags: tagsRes.results || [],
        timeline: timelineRes.results || [],
        evidence: evidenceRes.results || [],
        claims: claimsRes.results || [],
        sources: sourcesRes.results || [],
        versions: versionsRes.results || [],
        report: primaryReport || null,
        sections,
      },
      c.get('requestId')
    )
  );
});

eventsRoutes.post('/events', requirePermission('events:write'), async c => {
  const parsed = eventBodySchema.safeParse(await c.req.json().catch(() => null));
  if (!parsed.success) {
    return c.json(errPayload('VALIDATION_ERROR', '事件参数校验失败。', c.get('requestId'), parsed.error.flatten()), 400);
  }
  const d = parsed.data;
  const user = c.get('user');
  let catId = d.categoryId ?? null;
  if (!catId && d.categoryName) {
    const cat = await c.env.DB.prepare('SELECT id FROM event_categories WHERE name = ? LIMIT 1')
      .bind(d.categoryName)
      .first<{ id: number }>();
    catId = cat?.id ?? null;
  }

  const slug = `${slugify(d.title)}-${Date.now().toString(36)}`;
  const now = nowIso();
  const status = d.lifecycleStatus || 'draft';

  const ins = await c.env.DB.prepare(
    `INSERT INTO events (
      slug, title, summary, overview_md, cover_url, category_id,
      lifecycle_status, truth_status, is_pinned, is_recommended, is_hot_gossip,
      heat_score, completeness_score, first_public_at, published_at, author_id, created_at, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  )
    .bind(
      slug,
      d.title,
      d.summary,
      d.overviewMd,
      d.coverUrl,
      catId,
      status,
      d.truthStatus || '持续发展中',
      d.isPinned ? 1 : 0,
      d.isRecommended ? 1 : 0,
      d.isHotGossip ? 1 : 0,
      d.heatScore ?? 50,
      d.completenessScore ?? 30,
      d.firstPublicAt || now,
      status === 'published' ? now : null,
      user?.id ?? null,
      now,
      now
    )
    .run();

  const eventId = Number(ins.meta?.last_row_id || 0);

  if (d.tags?.length && eventId) {
    for (const tagName of d.tags) {
      const tSlug = slugify(tagName);
      await c.env.DB.prepare('INSERT OR IGNORE INTO event_tags (slug, name) VALUES (?, ?)').bind(tSlug, tagName).run();
      const tagRow = await c.env.DB.prepare('SELECT id FROM event_tags WHERE name = ? LIMIT 1').bind(tagName).first<{ id: number }>();
      if (tagRow) {
        await c.env.DB.prepare('INSERT OR IGNORE INTO event_tag_relations (event_id, tag_id) VALUES (?, ?)')
          .bind(eventId, tagRow.id)
          .run();
      }
    }
  }

  await c.env.DB.prepare(
    `INSERT INTO event_versions (event_id, version_no, title, summary, overview_md, lifecycle_status, truth_status, change_note, editor_id)
     VALUES (?, 1, ?, ?, ?, ?, ?, ?, ?)`
  )
    .bind(eventId, d.title, d.summary, d.overviewMd, status, d.truthStatus || '持续发展中', d.changeNote || '创建事件', user?.id ?? null)
    .run();

  await bumpFeedVersion(c.env.CACHE_KV);
  await logAdminAudit(c.env, {
    actor: user,
    action: 'events.create',
    targetType: 'event',
    targetId: eventId,
    afterSummary: d.title,
    requestId: c.get('requestId'),
    resultStatus: 'success',
  });

  const created = await c.env.DB.prepare('SELECT * FROM events WHERE id = ?').bind(eventId).first();
  return c.json(okPayload(created, c.get('requestId')), 201);
});

eventsRoutes.patch('/events/:id', requirePermission('events:write'), async c => {
  const id = Number(c.req.param('id'));
  const existing = await c.env.DB.prepare('SELECT * FROM events WHERE id = ? LIMIT 1').bind(id).first<Record<string, any>>();
  if (!existing) return c.json(errPayload('NOT_FOUND', '未找到该事件。', c.get('requestId')), 404);

  const parsed = eventBodySchema.partial().extend({ restore: z.boolean().optional() }).safeParse(await c.req.json().catch(() => null));
  if (!parsed.success) {
    return c.json(errPayload('VALIDATION_ERROR', '更新参数无效。', c.get('requestId'), parsed.error.flatten()), 400);
  }
  const d = parsed.data;
  const user = c.get('user');
  const now = nowIso();

  const nextTitle = d.title ?? existing.title;
  const nextSummary = d.summary ?? existing.summary;
  const nextOverview = d.overviewMd ?? existing.overview_md;
  const nextCover = d.coverUrl ?? existing.cover_url;
  const nextCat = d.categoryId !== undefined ? d.categoryId : existing.category_id;
  const nextStatus = d.lifecycleStatus ?? existing.lifecycle_status;
  const nextTruth = d.truthStatus ?? existing.truth_status;
  const nextDeleted = d.restore ? null : existing.deleted_at;

  await c.env.DB.prepare(
    `UPDATE events SET
      title = ?, summary = ?, overview_md = ?, cover_url = ?, category_id = ?,
      lifecycle_status = ?, truth_status = ?,
      is_pinned = ?, is_recommended = ?, is_hot_gossip = ?,
      heat_score = ?, completeness_score = ?,
      published_at = CASE WHEN ? = 'published' AND published_at IS NULL THEN ? ELSE published_at END,
      deleted_at = ?, updated_at = ?
     WHERE id = ?`
  )
    .bind(
      nextTitle,
      nextSummary,
      nextOverview,
      nextCover,
      nextCat,
      nextStatus,
      nextTruth,
      d.isPinned !== undefined ? (d.isPinned ? 1 : 0) : existing.is_pinned,
      d.isRecommended !== undefined ? (d.isRecommended ? 1 : 0) : existing.is_recommended,
      d.isHotGossip !== undefined ? (d.isHotGossip ? 1 : 0) : existing.is_hot_gossip,
      d.heatScore ?? existing.heat_score,
      d.completenessScore ?? existing.completeness_score,
      nextStatus,
      now,
      nextDeleted,
      now,
      id
    )
    .run();

  const verRow = await c.env.DB.prepare('SELECT COALESCE(MAX(version_no), 0) AS max_v FROM event_versions WHERE event_id = ?')
    .bind(id)
    .first<{ max_v: number }>();
  const nextVer = Number(verRow?.max_v || 0) + 1;
  await c.env.DB.prepare(
    `INSERT INTO event_versions (event_id, version_no, title, summary, overview_md, lifecycle_status, truth_status, change_note, editor_id)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
  )
    .bind(id, nextVer, nextTitle, nextSummary, nextOverview, nextStatus, nextTruth, d.changeNote || '编辑更新', user?.id ?? null)
    .run();

  await kvDelete(c.env.CACHE_KV, CACHE_KEYS.eventDetail(id));
  await bumpFeedVersion(c.env.CACHE_KV);
  await logAdminAudit(c.env, {
    actor: user,
    action: 'events.update',
    targetType: 'event',
    targetId: id,
    beforeSummary: existing.title,
    afterSummary: `${nextTitle} [${nextStatus}]`,
    requestId: c.get('requestId'),
    resultStatus: 'success',
  });

  const updated = await c.env.DB.prepare('SELECT * FROM events WHERE id = ?').bind(id).first();
  return c.json(okPayload(updated, c.get('requestId')));
});

eventsRoutes.delete('/events/:id', requirePermission('events:delete'), async c => {
  const id = Number(c.req.param('id'));
  const existing = await c.env.DB.prepare('SELECT id, title FROM events WHERE id = ?').bind(id).first<{ id: number; title: string }>();
  if (!existing) return c.json(errPayload('NOT_FOUND', '事件不存在。', c.get('requestId')), 404);

  const now = nowIso();
  await c.env.DB.prepare("UPDATE events SET deleted_at = ?, lifecycle_status = 'archived', updated_at = ? WHERE id = ?")
    .bind(now, now, id)
    .run();
  await kvDelete(c.env.CACHE_KV, CACHE_KEYS.eventDetail(id));
  await bumpFeedVersion(c.env.CACHE_KV);

  await logAdminAudit(c.env, {
    actor: c.get('user'),
    action: 'events.soft_delete',
    targetType: 'event',
    targetId: id,
    beforeSummary: existing.title,
    requestId: c.get('requestId'),
    resultStatus: 'success',
  });
  return c.json(okPayload({ id, deleted: true }, c.get('requestId')));
});

// 时间轴路由
eventsRoutes.get('/events/:id/timeline', async c => {
  const eventId = Number(c.req.param('id'));
  const rows = await c.env.DB.prepare(
    `SELECT t.*, s.name AS source_name, s.url AS source_url
     FROM event_timeline t
     LEFT JOIN sources s ON s.id = t.source_id
     WHERE t.event_id = ? AND t.deleted_at IS NULL
     ORDER BY t.sort_order ASC, COALESCE(t.occurred_at, t.public_published_at, t.collected_at) ASC`
  )
    .bind(eventId)
    .all();
  return c.json(okPayload({ items: rows.results || [] }, c.get('requestId')));
});

eventsRoutes.post('/events/:id/timeline', requirePermission('events:write'), async c => {
  const eventId = Number(c.req.param('id'));
  const parsed = timelineNodeSchema.safeParse(await c.req.json().catch(() => null));
  if (!parsed.success) {
    return c.json(errPayload('VALIDATION_ERROR', '时间轴节点参数无效。', c.get('requestId'), parsed.error.flatten()), 400);
  }
  const d = parsed.data;
  const now = nowIso();
  const ins = await c.env.DB.prepare(
    `INSERT INTO event_timeline (
      event_id, stage_label, description, time_kind,
      occurred_at, public_published_at, collected_at, verified_at,
      credibility, source_id, evidence_id, sort_order, revision_reason, created_at, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  )
    .bind(
      eventId,
      d.stageLabel,
      d.description,
      d.timeKind,
      d.occurredAt || null,
      d.publicPublishedAt || null,
      now,
      d.verifiedAt || null,
      d.credibility,
      d.sourceId || null,
      d.evidenceId || null,
      d.sortOrder,
      d.revisionReason,
      now,
      now
    )
    .run();

  const nodeId = Number(ins.meta?.last_row_id || 0);
  await kvDelete(c.env.CACHE_KV, CACHE_KEYS.eventDetail(eventId));
  await logAdminAudit(c.env, {
    actor: c.get('user'),
    action: 'timeline.create',
    targetType: 'timeline',
    targetId: nodeId,
    afterSummary: `事件#${eventId}: ${d.stageLabel}`,
    requestId: c.get('requestId'),
    resultStatus: 'success',
  });
  const row = await c.env.DB.prepare('SELECT * FROM event_timeline WHERE id = ?').bind(nodeId).first();
  return c.json(okPayload(row, c.get('requestId')), 201);
});

eventsRoutes.patch('/timeline/:id', requirePermission('events:write'), async c => {
  const id = Number(c.req.param('id'));
  const existing = await c.env.DB.prepare('SELECT * FROM event_timeline WHERE id = ? LIMIT 1').bind(id).first<Record<string, any>>();
  if (!existing) return c.json(errPayload('NOT_FOUND', '时间节点不存在。', c.get('requestId')), 404);
  const parsed = timelineNodeSchema.partial().safeParse(await c.req.json().catch(() => null));
  if (!parsed.success) return c.json(errPayload('VALIDATION_ERROR', '更新参数无效。', c.get('requestId')), 400);
  const d = parsed.data;
  await c.env.DB.prepare(
    `UPDATE event_timeline SET
      stage_label = ?, description = ?, time_kind = ?,
      occurred_at = ?, public_published_at = ?, verified_at = ?,
      credibility = ?, source_id = ?, evidence_id = ?, sort_order = ?, revision_reason = ?, updated_at = ?
     WHERE id = ?`
  )
    .bind(
      d.stageLabel ?? existing.stage_label,
      d.description ?? existing.description,
      d.timeKind ?? existing.time_kind,
      d.occurredAt !== undefined ? d.occurredAt : existing.occurred_at,
      d.publicPublishedAt !== undefined ? d.publicPublishedAt : existing.public_published_at,
      d.verifiedAt !== undefined ? d.verifiedAt : existing.verified_at,
      d.credibility ?? existing.credibility,
      d.sourceId !== undefined ? d.sourceId : existing.source_id,
      d.evidenceId !== undefined ? d.evidenceId : existing.evidence_id,
      d.sortOrder ?? existing.sort_order,
      d.revisionReason ?? existing.revision_reason,
      nowIso(),
      id
    )
    .run();
  await kvDelete(c.env.CACHE_KV, CACHE_KEYS.eventDetail(existing.event_id));
  const row = await c.env.DB.prepare('SELECT * FROM event_timeline WHERE id = ?').bind(id).first();
  return c.json(okPayload(row, c.get('requestId')));
});

eventsRoutes.delete('/timeline/:id', requirePermission('events:write'), async c => {
  const id = Number(c.req.param('id'));
  const existing = await c.env.DB.prepare('SELECT event_id FROM event_timeline WHERE id = ?').bind(id).first<{ event_id: number }>();
  if (!existing) return c.json(errPayload('NOT_FOUND', '时间节点不存在。', c.get('requestId')), 404);
  await c.env.DB.prepare('UPDATE event_timeline SET deleted_at = ? WHERE id = ?').bind(nowIso(), id).run();
  await kvDelete(c.env.CACHE_KV, CACHE_KEYS.eventDetail(existing.event_id));
  return c.json(okPayload({ id, deleted: true }, c.get('requestId')));
});
