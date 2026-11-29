'use strict';

import { ERROR_CODES, pageData, success } from '../_contract.js';
import { error, getAdminSession, json, methodNotAllowed, parseJson, requireDb, sameOrigin, serverError } from '../auth/_auth.js';

const specs = {
  friends: {
    table: 'friends',
    fields: ['name', 'avatar', 'description', 'url', 'sortOrder', 'enabled'],
    columns: ['name', 'avatar', 'description', 'url', 'sort_order', 'enabled'],
    required: ['name', 'url'],
    map: row => ({ id: Number(row.id), name: row.name, avatar: row.avatar, description: row.description, url: row.url, sortOrder: Number(row.sort_order), enabled: Boolean(row.enabled), createdAt: row.created_at, updatedAt: row.updated_at }),
  },
  skills: {
    table: 'skills',
    fields: ['name', 'command', 'description', 'category', 'state', 'sortOrder', 'enabled'],
    columns: ['name', 'command', 'description', 'category', 'state', 'sort_order', 'enabled'],
    required: ['name', 'command'],
    map: row => ({ id: Number(row.id), name: row.name, command: row.command, description: row.description, category: row.category, state: row.state, sortOrder: Number(row.sort_order), enabled: Boolean(row.enabled), createdAt: row.created_at, updatedAt: row.updated_at }),
  },
};

function clean(resource, input, partial = false) {
  const spec = specs[resource];
  if (!input || typeof input !== 'object' || Array.isArray(input)) return { error: '请求内容必须是 JSON 对象。' };
  const value = {};
  for (const field of spec.fields) {
    if (!(field in input)) continue;
    const item = input[field];
    if (field === 'enabled') {
      if (typeof item !== 'boolean') return { error: `${field} 必须是布尔值。` };
      value[field] = item ? 1 : 0;
    } else if (field === 'sortOrder') {
      if (!Number.isInteger(item) || item < 0 || item > 1000000) return { error: `${field} 必须是有效的非负整数。` };
      value[field] = item;
    } else {
      if (typeof item !== 'string' || item.length > (field === 'description' ? 2000 : 240)) return { error: `${field} 格式或长度无效。` };
      const text = item.trim();
      if (['url', 'avatar'].includes(field) && text) {
        try { const parsed = new URL(text); if (!['https:', 'http:'].includes(parsed.protocol)) throw new Error(); }
        catch (_) { return { error: `${field} 必须是有效的 HTTP(S) URL。` }; }
      }
      if (field === 'command' && !/^\/[\p{L}\p{N}_-]{1,32}$/u.test(text)) return { error: 'command 必须是以 / 开头的有效命令。' };
      value[field] = text;
    }
  }
  if (!partial) for (const field of spec.required) if (!value[field]) return { error: `${field} 为必填项。` };
  if (!Object.keys(value).length) return { error: '没有可保存的字段。' };
  return { value };
}

export async function collection(request, env, resource) {
  const spec = specs[resource];
  if (!spec) return error(ERROR_CODES.NOT_FOUND, '资源不存在。', 404);
  if (!sameOrigin(request)) return error(ERROR_CODES.FORBIDDEN, '只允许本站同源请求。', 403);
  const user = await getAdminSession(request, env);
  if (!user) return error(ERROR_CODES.UNAUTHORIZED, '请先登录管理员账号。', 401);
  try {
    const db = requireDb(env);
    if (request.method === 'GET') {
      const url = new URL(request.url);
      const page = Math.max(1, Math.min(100000, Number(url.searchParams.get('page') || 1)));
      const pageSize = Math.max(1, Math.min(100, Number(url.searchParams.get('page_size') || 20)));
      const [rows, count] = await Promise.all([
        db.prepare(`SELECT * FROM ${spec.table} ORDER BY sort_order ASC, id DESC LIMIT ? OFFSET ?`).bind(pageSize, (page - 1) * pageSize).all(),
        db.prepare(`SELECT COUNT(*) AS total FROM ${spec.table}`).first(),
      ]);
      return json(success(pageData((rows.results || []).map(spec.map), Number(count?.total || 0), page, pageSize)));
    }
    if (request.method !== 'POST') return methodNotAllowed('GET, POST');
    let body; try { body = await parseJson(request); } catch (_) { return error(ERROR_CODES.VALIDATION, '请求 JSON 无效或过大。', 400); }
    const result = clean(resource, body);
    if (result.error) return error(ERROR_CODES.VALIDATION, result.error, 422, { fields: {} });
    const fields = Object.keys(result.value);
    const columns = fields.map(field => spec.columns[spec.fields.indexOf(field)]);
    const values = fields.map(field => result.value[field]);
    const inserted = await db.prepare(`INSERT INTO ${spec.table} (${columns.join(', ')}) VALUES (${columns.map(() => '?').join(', ')})`).bind(...values).run();
    const row = await db.prepare(`SELECT * FROM ${spec.table} WHERE id = ?`).bind(inserted.meta.last_row_id).first();
    return json(success(spec.map(row)), 201);
  } catch (_) { return serverError(); }
}

export async function item(request, env, resource, idValue) {
  const spec = specs[resource];
  if (!spec) return error(ERROR_CODES.NOT_FOUND, '资源不存在。', 404);
  if (!sameOrigin(request)) return error(ERROR_CODES.FORBIDDEN, '只允许本站同源请求。', 403);
  const user = await getAdminSession(request, env);
  if (!user) return error(ERROR_CODES.UNAUTHORIZED, '请先登录管理员账号。', 401);
  const id = Number(idValue);
  if (!Number.isSafeInteger(id) || id < 1) return error(ERROR_CODES.VALIDATION, '资源 ID 无效。', 422);
  try {
    const db = requireDb(env);
    const current = await db.prepare(`SELECT * FROM ${spec.table} WHERE id = ?`).bind(id).first();
    if (!current) return error(ERROR_CODES.NOT_FOUND, '资源不存在。', 404);
    if (request.method === 'GET') return json(success(spec.map(current)));
    if (request.method === 'DELETE') {
      await db.prepare(`DELETE FROM ${spec.table} WHERE id = ?`).bind(id).run();
      return json(success({ id, deleted: true }));
    }
    if (!['PUT', 'PATCH'].includes(request.method)) return methodNotAllowed('GET, PUT, PATCH, DELETE');
    let body; try { body = await parseJson(request); } catch (_) { return error(ERROR_CODES.VALIDATION, '请求 JSON 无效或过大。', 400); }
    const cleanResult = clean(resource, body, request.method === 'PATCH');
    if (cleanResult.error) return error(ERROR_CODES.VALIDATION, cleanResult.error, 422, { fields: {} });
    const fields = Object.keys(cleanResult.value);
    const assignments = fields.map(field => `${spec.columns[spec.fields.indexOf(field)]} = ?`);
    assignments.push("updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now')");
    await db.prepare(`UPDATE ${spec.table} SET ${assignments.join(', ')} WHERE id = ?`).bind(...fields.map(field => cleanResult.value[field]), id).run();
    const updated = await db.prepare(`SELECT * FROM ${spec.table} WHERE id = ?`).bind(id).first();
    return json(success(spec.map(updated)));
  } catch (_) { return serverError(); }
}
