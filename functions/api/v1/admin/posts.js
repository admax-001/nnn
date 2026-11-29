'use strict';

import { ERROR_CODES, pageData, success } from '../../_contract.js';
import { error, getAdminSession, json, methodNotAllowed, parseJson, requireDb, sameOrigin, serverError } from '../auth/_auth.js';

function safeSlug(value) { return typeof value === 'string' && /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(value) && value.length <= 120; }
function tagsValue(value) { return Array.isArray(value) && value.length <= 32 && value.every(tag => typeof tag === 'string' && tag.trim().length <= 64); }
function mapPost(row) {
  let tags = []; try { tags = JSON.parse(row.tags || '[]'); } catch (_) {}
  return { id: Number(row.id), slug: row.slug, type: row.type, title: row.title, summary: row.summary, content: row.content_md, tags, draft: Boolean(row.draft), minutes: Number(row.minutes), readCount: Number(row.read_count), likeCount: Number(row.like_count), publishedAt: row.published_at, scheduledAt: row.scheduled_at, deletedAt: row.deleted_at, createdAt: row.created_at, updatedAt: row.updated_at };
}

export async function onRequest({ request, env }) {
  if (!sameOrigin(request)) return error(ERROR_CODES.FORBIDDEN, '只允许本站同源请求。', 403);
  const user = await getAdminSession(request, env);
  if (!user) return error(ERROR_CODES.UNAUTHORIZED, '请先登录管理员账号。', 401);
  try {
    const db = requireDb(env);
    if (request.method === 'GET') {
      const url = new URL(request.url);
      const page = Math.max(1, Math.min(100000, Number(url.searchParams.get('page') || 1)));
      const pageSize = Math.max(1, Math.min(100, Number(url.searchParams.get('page_size') || 20)));
      const status = url.searchParams.get('status') || 'all';
      const type = url.searchParams.get('type') || 'post';
      if (!['all', 'published', 'draft', 'trash'].includes(status) || !['post', 'note', 'all'].includes(type)) return error(ERROR_CODES.VALIDATION, '筛选条件无效。', 422);
      const conditions = [];
      const binds = [];
      if (status === 'trash') conditions.push('deleted_at IS NOT NULL'); else conditions.push('deleted_at IS NULL');
      if (status === 'published') conditions.push('draft = 0 AND (scheduled_at IS NULL OR scheduled_at <= ?)'), binds.push(new Date().toISOString());
      if (status === 'draft') conditions.push('draft = 1');
      if (type !== 'all') conditions.push('type = ?'), binds.push(type);
      const where = conditions.join(' AND ');
      const [rows, count] = await Promise.all([
        db.prepare(`SELECT * FROM posts WHERE ${where} ORDER BY updated_at DESC LIMIT ? OFFSET ?`).bind(...binds, pageSize, (page - 1) * pageSize).all(),
        db.prepare(`SELECT COUNT(*) AS total FROM posts WHERE ${where}`).bind(...binds).first(),
      ]);
      return json(success(pageData((rows.results || []).map(mapPost), Number(count?.total || 0), page, pageSize)));
    }
    if (request.method !== 'POST') return methodNotAllowed('GET, POST');
    let body; try { body = await parseJson(request); } catch (_) { return error(ERROR_CODES.VALIDATION, '请求 JSON 无效或过大。', 400); }
    if (!safeSlug(body?.slug) || typeof body?.title !== 'string' || !body.title.trim() || body.title.length > 180 || typeof body?.content !== 'string' || body.content.length > 200000 || typeof (body.summary ?? '') !== 'string' || (body.summary ?? '').length > 1000 || !tagsValue(body.tags ?? [])) {
      return error(ERROR_CODES.VALIDATION, '文章字段格式无效。', 422, { fields: { slug: 'required slug format', title: 'required, max 180', content: 'required, max 200000', tags: 'string array, max 32' } });
    }
    const type = body.type === 'note' ? 'note' : body.type === undefined || body.type === 'post' ? body.type || 'post' : null;
    if (!type) return error(ERROR_CODES.VALIDATION, 'type 只能为 post 或 note。', 422);
    const draft = body.draft === undefined ? 1 : body.draft === true ? 1 : body.draft === false ? 0 : null;
    if (draft === null) return error(ERROR_CODES.VALIDATION, 'draft 必须为布尔值。', 422);
    let scheduledAt = null;
    if (body.scheduledAt !== undefined && body.scheduledAt !== null && body.scheduledAt !== '') {
      const parsed = Date.parse(body.scheduledAt); if (!Number.isFinite(parsed)) return error(ERROR_CODES.VALIDATION, 'scheduledAt 必须为有效 ISO 时间。', 422);
      scheduledAt = new Date(parsed).toISOString();
    }
    const now = new Date().toISOString();
    const tags = JSON.stringify([...new Set((body.tags || []).map(tag => tag.trim()).filter(Boolean))]);
    const minutes = Math.max(1, Math.ceil(body.content.trim().split(/\s+/).filter(Boolean).length / 220));
    const publishedAt = draft ? null : (scheduledAt && scheduledAt > now ? null : now);
    const inserted = await db.prepare(`INSERT INTO posts (slug,type,title,summary,content_md,tags,draft,minutes,published_at,scheduled_at)
      VALUES (?,?,?,?,?,?,?,?,?,?)`).bind(body.slug, type, body.title.trim(), (body.summary || '').trim(), body.content, tags, draft, minutes, publishedAt, scheduledAt).run();
    const row = await db.prepare('SELECT * FROM posts WHERE id = ?').bind(inserted.meta.last_row_id).first();
    return json(success(mapPost(row)), 201);
  } catch (caught) {
    if (String(caught?.message || '').includes('UNIQUE')) return error(ERROR_CODES.VALIDATION, '文章 slug 已存在。', 409);
    return serverError();
  }
}
