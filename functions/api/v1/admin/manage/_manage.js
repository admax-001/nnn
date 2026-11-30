'use strict';

import { ERROR_CODES, pageData, success } from '../../_contract.js';
import { error, getAdminSession, json, methodNotAllowed, parseJson, requireDb, sameOrigin, serverError } from '../auth/_auth.js';

const specs = {
  pages: {
    table: 'pages', order: 'sort_order ASC, updated_at DESC',
    fields: ['slug', 'title', 'summary', 'content', 'draft', 'sortOrder'],
    columns: ['slug', 'title', 'summary', 'content_md', 'draft', 'sort_order'],
    required: ['slug', 'title', 'content'],
    map: row => ({ id: Number(row.id), slug: row.slug, title: row.title, summary: row.summary, content: row.content_md, draft: Boolean(row.draft), sortOrder: Number(row.sort_order), createdAt: row.created_at, updatedAt: row.updated_at }),
  },
  comments: {
    table: 'comments', order: 'created_at DESC, id DESC',
    fields: ['postSlug', 'author', 'body', 'status'],
    columns: ['post_slug', 'author', 'body', 'status'],
    required: ['body'],
    map: row => ({ id: Number(row.id), postSlug: row.post_slug, author: row.author, body: row.body, status: row.status, createdAt: row.created_at }),
  },
  assets: {
    table: 'assets', order: 'created_at DESC, id DESC',
    fields: ['name', 'url', 'mimeType', 'sizeBytes', 'altText'],
    columns: ['name', 'url', 'mime_type', 'size_bytes', 'alt_text'],
    required: ['name', 'url'],
    map: row => ({ id: Number(row.id), name: row.name, url: row.url, mimeType: row.mime_type, sizeBytes: Number(row.size_bytes), altText: row.alt_text, createdAt: row.created_at }),
  },
  projects: {
    table: 'projects', order: 'sort_order ASC, updated_at DESC',
    fields: ['slug', 'name', 'description', 'postSlugs', 'sortOrder', 'enabled'],
    columns: ['slug', 'name', 'description', 'post_slugs', 'sort_order', 'enabled'],
    required: ['slug', 'name'],
    map(row) {
      let postSlugs = []; try { postSlugs = JSON.parse(row.post_slugs || '[]'); } catch (_) {}
      return { id: Number(row.id), slug: row.slug, name: row.name, description: row.description, postSlugs, sortOrder: Number(row.sort_order), enabled: Boolean(row.enabled), createdAt: row.created_at, updatedAt: row.updated_at };
    },
  },
};

const slugPattern = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const commentStatuses = new Set(['pending', 'approved', 'spam', 'trash']);

function clean(resource, input, partial) {
  const spec = specs[resource];
  if (!input || typeof input !== 'object' || Array.isArray(input)) return { error: '请求内容必须是 JSON 对象。' };
  for (const key of Object.keys(input)) if (!spec.fields.includes(key)) return { error: `不支持字段：${key}` };
  const value = {};
  for (const field of spec.fields) {
    if (!(field in input)) continue;
    const item = input[field];
    if (['draft', 'enabled'].includes(field)) {
      if (typeof item !== 'boolean') return { error: `${field} 必须是布尔值。` };
      value[field] = item ? 1 : 0;
    } else if (field === 'sortOrder' || field === 'sizeBytes') {
      if (!Number.isSafeInteger(item) || item < 0 || item > 100000000000) return { error: `${field} 必须是有效的非负整数。` };
      value[field] = item;
    } else if (field === 'postSlugs') {
      if (!Array.isArray(item) || item.length > 100 || !item.every(slug => typeof slug === 'string' && slugPattern.test(slug))) return { error: 'postSlugs 必须是最多 100 个有效文章 slug 的数组。' };
      value[field] = JSON.stringify([...new Set(item)]);
    } else {
      if (typeof item !== 'string') return { error: `${field} 必须是字符串。` };
      const limits = { slug: 120, title: 180, name: 240, summary: 1000, content: 200000, description: 4000, body: 10000, author: 120, postSlug: 120, status: 20, url: 2048, mimeType: 160, altText: 500 };
      const text = item.trim();
      if (text.length > (limits[field] || 1000)) return { error: `${field} 超出长度限制。` };
      if (['slug', 'postSlug'].includes(field) && text && !slugPattern.test(text)) return { error: `${field} 格式无效。` };
      if (field === 'status' && !commentStatuses.has(text)) return { error: '评论状态无效。' };
      if (field === 'url') {
        try { const parsed = new URL(text); if (!['https:', 'http:'].includes(parsed.protocol)) throw new Error(); }
        catch (_) { return { error: 'url 必须是有效的 HTTP(S) URL。' }; }
      }
      if (field === 'mimeType' && text && !/^[\w.+-]+\/[\w.+-]+$/.test(text)) return { error: 'mimeType 格式无效。' };
      value[field] = text;
    }
  }
  if (!partial) for (const field of spec.required) if (value[field] === undefined || value[field] === '') return { error: `${field} 为必填项。` };
  if (!Object.keys(value).length) return { error: '没有可保存的字段。' };
  return { value };
}

export async function collection(request, env, resource) {
  if (!sameOrigin(request)) return error(ERROR_CODES.FORBIDDEN, '只允许本站同源请求。', 403);
  if (!await getAdminSession(request, env)) return error(ERROR_CODES.UNAUTHORIZED, '请先登录管理员账号。', 401);
  try {
    const db = requireDb(env);
    const url = new URL(request.url);
    if (resource === 'readers') {
      if (request.method !== 'GET') return methodNotAllowed('GET');
      const page = Math.max(1, Math.min(100000, Number(url.searchParams.get('page') || 1)));
      const pageSize = Math.max(1, Math.min(100, Number(url.searchParams.get('page_size') || 20)));
      const [rows, count] = await Promise.all([
        db.prepare('SELECT id, ip_hash, date, last_seen FROM visitors ORDER BY last_seen DESC LIMIT ? OFFSET ?').bind(pageSize, (page - 1) * pageSize).all(),
        db.prepare('SELECT COUNT(*) AS total FROM visitors').first(),
      ]);
      const items = (rows.results || []).map(row => ({ id: Number(row.id), visitor: `访客-${String(row.ip_hash || '').slice(0, 6)}`, date: row.date, lastSeen: row.last_seen }));
      return json(success(pageData(items, Number(count?.total || 0), page, pageSize)));
    }
    const spec = specs[resource];
    if (!spec) return error(ERROR_CODES.NOT_FOUND, '资源不存在。', 404);
    if (request.method === 'GET') {
      const page = Math.max(1, Math.min(100000, Number(url.searchParams.get('page') || 1)));
      const pageSize = Math.max(1, Math.min(100, Number(url.searchParams.get('page_size') || 20)));
      const status = resource === 'comments' ? url.searchParams.get('status') : null;
      const where = status && commentStatuses.has(status) ? ' WHERE status = ?' : '';
      const binds = where ? [status] : [];
      const [rows, count] = await Promise.all([
        db.prepare(`SELECT * FROM ${spec.table}${where} ORDER BY ${spec.order} LIMIT ? OFFSET ?`).bind(...binds, pageSize, (page - 1) * pageSize).all(),
        db.prepare(`SELECT COUNT(*) AS total FROM ${spec.table}${where}`).bind(...binds).first(),
      ]);
      return json(success(pageData((rows.results || []).map(spec.map), Number(count?.total || 0), page, pageSize)));
    }
    if (request.method !== 'POST') return methodNotAllowed('GET, POST');
    let body; try { body = await parseJson(request); } catch (_) { return error(ERROR_CODES.VALIDATION, '请求 JSON 无效或过大。', 400); }
    const result = clean(resource, body, false);
    if (result.error) return error(ERROR_CODES.VALIDATION, result.error, 422);
    const fields = Object.keys(result.value);
    const columns = fields.map(field => spec.columns[spec.fields.indexOf(field)]);
    const insert = await db.prepare(`INSERT INTO ${spec.table} (${columns.join(', ')}) VALUES (${columns.map(() => '?').join(', ')})`).bind(...fields.map(field => result.value[field])).run();
    const row = await db.prepare(`SELECT * FROM ${spec.table} WHERE id = ?`).bind(insert.meta.last_row_id).first();
    return json(success(spec.map(row)), 201);
  } catch (caught) {
    if (String(caught?.message || '').includes('UNIQUE')) return error(ERROR_CODES.VALIDATION, '唯一字段已存在。', 409);
    return serverError();
  }
}

export async function item(request, env, resource, idValue) {
  if (!sameOrigin(request)) return error(ERROR_CODES.FORBIDDEN, '只允许本站同源请求。', 403);
  if (!await getAdminSession(request, env)) return error(ERROR_CODES.UNAUTHORIZED, '请先登录管理员账号。', 401);
  const id = Number(idValue);
  if (!Number.isSafeInteger(id) || id < 1) return error(ERROR_CODES.VALIDATION, '资源 ID 无效。', 422);
  try {
    const db = requireDb(env);
    if (resource === 'readers') {
      const row = await db.prepare('SELECT id FROM visitors WHERE id = ?').bind(id).first();
      if (!row) return error(ERROR_CODES.NOT_FOUND, '访客记录不存在。', 404);
      if (request.method !== 'DELETE') return methodNotAllowed('DELETE');
      await db.prepare('DELETE FROM visitors WHERE id = ?').bind(id).run();
      return json(success({ id, deleted: true }));
    }
    const spec = specs[resource];
    if (!spec) return error(ERROR_CODES.NOT_FOUND, '资源不存在。', 404);
    const current = await db.prepare(`SELECT * FROM ${spec.table} WHERE id = ?`).bind(id).first();
    if (!current) return error(ERROR_CODES.NOT_FOUND, '记录不存在。', 404);
    if (request.method === 'GET') return json(success(spec.map(current)));
    if (request.method === 'DELETE') {
      await db.prepare(`DELETE FROM ${spec.table} WHERE id = ?`).bind(id).run();
      return json(success({ id, deleted: true }));
    }
    if (!['PUT', 'PATCH'].includes(request.method)) return methodNotAllowed('GET, PUT, PATCH, DELETE');
    let body; try { body = await parseJson(request); } catch (_) { return error(ERROR_CODES.VALIDATION, '请求 JSON 无效或过大。', 400); }
    const result = clean(resource, body, request.method === 'PATCH');
    if (result.error) return error(ERROR_CODES.VALIDATION, result.error, 422);
    const fields = Object.keys(result.value);
    const assignments = fields.map(field => `${spec.columns[spec.fields.indexOf(field)]} = ?`);
    if (resource !== 'comments' && resource !== 'assets') assignments.push("updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now')");
    await db.prepare(`UPDATE ${spec.table} SET ${assignments.join(', ')} WHERE id = ?`).bind(...fields.map(field => result.value[field]), id).run();
    const updated = await db.prepare(`SELECT * FROM ${spec.table} WHERE id = ?`).bind(id).first();
    return json(success(spec.map(updated)));
  } catch (caught) {
    if (String(caught?.message || '').includes('UNIQUE')) return error(ERROR_CODES.VALIDATION, '唯一字段已存在。', 409);
    return serverError();
  }
}
