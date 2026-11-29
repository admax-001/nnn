'use strict';

import { ERROR_CODES, success } from '../../../_contract.js';
import { error, getAdminSession, json, methodNotAllowed, parseJson, requireDb, sameOrigin, serverError } from '../../auth/_auth.js';

const slugPattern = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
function mapPost(row) {
  let tags = []; try { tags = JSON.parse(row.tags || '[]'); } catch (_) {}
  return { id: Number(row.id), slug: row.slug, type: row.type, title: row.title, summary: row.summary, content: row.content_md, tags, draft: Boolean(row.draft), minutes: Number(row.minutes), readCount: Number(row.read_count), likeCount: Number(row.like_count), publishedAt: row.published_at, scheduledAt: row.scheduled_at, deletedAt: row.deleted_at, createdAt: row.created_at, updatedAt: row.updated_at };
}

export async function onRequest({ request, env, params }) {
  if (!sameOrigin(request)) return error(ERROR_CODES.FORBIDDEN, '只允许本站同源请求。', 403);
  const user = await getAdminSession(request, env);
  if (!user) return error(ERROR_CODES.UNAUTHORIZED, '请先登录管理员账号。', 401);
  const slug = params?.slug;
  if (typeof slug !== 'string' || !slugPattern.test(slug)) return error(ERROR_CODES.VALIDATION, 'slug 无效。', 422);
  try {
    const db = requireDb(env);
    const row = await db.prepare('SELECT * FROM posts WHERE slug = ?').bind(slug).first();
    if (!row) return error(ERROR_CODES.NOT_FOUND, '文章不存在。', 404);
    if (request.method === 'GET') return json(success(mapPost(row)));
    if (request.method === 'DELETE') {
      await db.prepare("UPDATE posts SET deleted_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now'), updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now') WHERE slug = ? AND deleted_at IS NULL").bind(slug).run();
      return json(success({ slug, deleted: true }));
    }
    if (!['PUT', 'PATCH'].includes(request.method)) return methodNotAllowed('GET, PUT, PATCH, DELETE');
    let body; try { body = await parseJson(request); } catch (_) { return error(ERROR_CODES.VALIDATION, '请求 JSON 无效或过大。', 400); }
    const fields = {};
    const allowed = ['title', 'summary', 'content', 'tags', 'draft', 'type', 'scheduledAt'];
    for (const key of Object.keys(body || {})) if (!allowed.includes(key)) return error(ERROR_CODES.VALIDATION, `不支持修改字段：${key}`, 422);
    if (request.method === 'PUT') for (const key of ['title', 'content', 'tags']) if (!(key in body)) return error(ERROR_CODES.VALIDATION, `PUT 缺少必填字段：${key}`, 422);
    if ('title' in body) { if (typeof body.title !== 'string' || !body.title.trim() || body.title.length > 180) return error(ERROR_CODES.VALIDATION, 'title 无效。', 422); fields.title = body.title.trim(); }
    if ('summary' in body) { if (typeof body.summary !== 'string' || body.summary.length > 1000) return error(ERROR_CODES.VALIDATION, 'summary 无效。', 422); fields.summary = body.summary.trim(); }
    if ('content' in body) { if (typeof body.content !== 'string' || body.content.length > 200000) return error(ERROR_CODES.VALIDATION, 'content 无效。', 422); fields.content_md = body.content; }
    if ('tags' in body) { if (!Array.isArray(body.tags) || body.tags.length > 32 || !body.tags.every(tag => typeof tag === 'string' && tag.trim().length <= 64)) return error(ERROR_CODES.VALIDATION, 'tags 无效。', 422); fields.tags = JSON.stringify([...new Set(body.tags.map(tag => tag.trim()).filter(Boolean))]); }
    if ('draft' in body) { if (typeof body.draft !== 'boolean') return error(ERROR_CODES.VALIDATION, 'draft 必须为布尔值。', 422); fields.draft = body.draft ? 1 : 0; }
    if ('type' in body) { if (!['post', 'note'].includes(body.type)) return error(ERROR_CODES.VALIDATION, 'type 无效。', 422); fields.type = body.type; }
    if ('scheduledAt' in body) { if (body.scheduledAt === null || body.scheduledAt === '') fields.scheduled_at = null; else { const time = Date.parse(body.scheduledAt); if (!Number.isFinite(time)) return error(ERROR_CODES.VALIDATION, 'scheduledAt 无效。', 422); fields.scheduled_at = new Date(time).toISOString(); } }
    if (!Object.keys(fields).length) return error(ERROR_CODES.VALIDATION, '没有可更新的字段。', 422);
    if ('content' in body) fields.minutes = Math.max(1, Math.ceil(body.content.trim().split(/\s+/).filter(Boolean).length / 220));
    if (fields.draft === 1) fields.published_at = null;
    else if (fields.draft === 0 && !row.published_at) fields.published_at = new Date().toISOString();
    const columns = Object.keys(fields);
    const assignments = columns.map(column => `${column} = ?`);
    assignments.push("updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now')");
    await db.prepare(`UPDATE posts SET ${assignments.join(', ')} WHERE slug = ?`).bind(...columns.map(column => fields[column]), slug).run();
    const updated = await db.prepare('SELECT * FROM posts WHERE slug = ?').bind(slug).first();
    return json(success(mapPost(updated)));
  } catch (_) { return serverError(); }
}
