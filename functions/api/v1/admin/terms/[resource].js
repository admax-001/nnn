'use strict';

import { ERROR_CODES, pageData, success } from '../_contract.js';
import { error, getAdminSession, json, methodNotAllowed, parseJson, requireDb, sameOrigin, serverError } from '../auth/_auth.js';

const specs = {
  categories: {
    slugLabel: '分类',
  },
  tags: {
    slugLabel: '标签',
  },
};

function validSlug(value) {
  return typeof value === 'string' && /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(value) && value.length >= 1 && value.length <= 120;
}

function clean(body, partial = false) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) return { error: '请求内容必须是 JSON 对象。' };
  const allowed = new Set(['name', 'slug', 'description', 'sortOrder', 'enabled']);
  for (const key of Object.keys(body)) if (!allowed.has(key)) return { error: `不支持字段：${key}` };
  const value = {};
  if ('name' in body) {
    if (typeof body.name !== 'string' || !body.name.trim() || body.name.trim().length > 64) return { error: 'name 必须是 1–64 个字符。' };
    value.name = body.name.trim();
  }
  if ('slug' in body) {
    if (!validSlug(body.slug)) return { error: 'slug 只能包含小写字母、数字和连字符。' };
    value.slug = body.slug;
  }
  if ('description' in body) {
    if (typeof body.description !== 'string' || body.description.length > 1000) return { error: 'description 长度不能超过 1000。' };
    value.description = body.description.trim();
  }
  if ('sortOrder' in body) {
    if (!Number.isInteger(body.sortOrder) || body.sortOrder < 0 || body.sortOrder > 1000000) return { error: 'sortOrder 必须是有效的非负整数。' };
    value.sortOrder = body.sortOrder;
  }
  if ('enabled' in body) {
    if (typeof body.enabled !== 'boolean') return { error: 'enabled 必须是布尔值。' };
    value.enabled = body.enabled ? 1 : 0;
  }
  if (!partial) {
    if (!value.name) return { error: 'name 为必填项。' };
  }
  if (!Object.keys(value).length) return { error: '没有可保存的字段。' };
  return { value };
}

function mapRow(row) {
  return {
    id: Number(row.id),
    slug: row.slug,
    name: row.name,
    description: row.description,
    sortOrder: Number(row.sort_order),
    enabled: Boolean(row.enabled),
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export async function onRequest({ request, env, params }) {
  if (!sameOrigin(request)) return error(ERROR_CODES.FORBIDDEN, '只允许本站同源请求。', 403);
  const user = await getAdminSession(request, env);
  if (!user) return error(ERROR_CODES.UNAUTHORIZED, '请先登录管理员账号。', 401);
  const resource = params?.resource;
  if (!specs[resource]) return error(ERROR_CODES.NOT_FOUND, '资源不存在。', 404);

  try {
    const db = requireDb(env);
    const table = resource;
    const url = new URL(request.url);

    if (!params?.slug) {
      if (request.method === 'GET') {
        const page = Math.max(1, Math.min(100000, Number(url.searchParams.get('page') || 1)));
        const pageSize = Math.max(1, Math.min(100, Number(url.searchParams.get('page_size') || 20)));
        const [rows, count] = await Promise.all([
          db.prepare(`SELECT * FROM ${table} ORDER BY sort_order ASC, name COLLATE NOCASE ASC LIMIT ? OFFSET ?`).bind(pageSize, (page - 1) * pageSize).all(),
          db.prepare(`SELECT COUNT(*) AS total FROM ${table}`).first(),
        ]);
        return json(success(pageData((rows.results || []).map(mapRow), Number(count?.total || 0), page, pageSize)));
      }
      if (request.method !== 'POST') return methodNotAllowed('GET, POST');
      let body; try { body = await parseJson(request); } catch (_) { return error(ERROR_CODES.VALIDATION, '请求 JSON 无效或过大。', 400); }
      const result = clean(body);
      if (result.error) return error(ERROR_CODES.VALIDATION, result.error, 422);
      const value = result.value;
      const slug = value.slug || value.name.normalize('NFKD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'item';
      if (!validSlug(slug)) return error(ERROR_CODES.VALIDATION, '无法生成有效 slug。', 422);
      const inserted = await db.prepare(`INSERT INTO ${table} (slug,name,description,sort_order,enabled) VALUES (?,?,?,?,?)`)
        .bind(slug, value.name, value.description || '', value.sortOrder || 0, value.enabled === undefined ? 1 : value.enabled).run();
      const row = await db.prepare(`SELECT * FROM ${table} WHERE id = ?`).bind(inserted.meta.last_row_id).first();
      return json(success(mapRow(row)), 201);
    }

    const slug = params.slug;
    if (!validSlug(slug)) return error(ERROR_CODES.VALIDATION, 'slug 无效。', 422);
    const current = await db.prepare(`SELECT * FROM ${table} WHERE slug = ?`).bind(slug).first();
    if (!current) return error(ERROR_CODES.NOT_FOUND, `${specs[resource].slugLabel}不存在。`, 404);

    if (request.method === 'GET') return json(success(mapRow(current)));
    if (request.method === 'DELETE') {
      await db.batch([
        db.prepare(`DELETE FROM post_${resource} WHERE ${resource === 'categories' ? 'category_id' : 'tag_id'} = ?`).bind(Number(current.id)),
        db.prepare(`DELETE FROM ${table} WHERE id = ?`).bind(Number(current.id)),
      ]);
      return json(success({ slug, deleted: true }));
    }
    if (!['PUT', 'PATCH'].includes(request.method)) return methodNotAllowed('GET, PUT, PATCH, DELETE');
    let body; try { body = await parseJson(request); } catch (_) { return error(ERROR_CODES.VALIDATION, '请求 JSON 无效或过大。', 400); }
    const result = clean(body, request.method === 'PATCH');
    if (result.error) return error(ERROR_CODES.VALIDATION, result.error, 422);
    const value = result.value;
    if (request.method === 'PUT' && (!value.name || !value.slug)) {
      if (!value.name) return error(ERROR_CODES.VALIDATION, 'PUT 缺少 name。', 422);
      if (!value.slug) value.slug = current.slug;
    }
    const columns = [];
    const binds = [];
    for (const [field, column] of [['name', 'name'], ['slug', 'slug'], ['description', 'description'], ['sortOrder', 'sort_order'], ['enabled', 'enabled']]) {
      if (field in value) { columns.push(`${column} = ?`); binds.push(value[field]); }
    }
    if (!columns.length) return error(ERROR_CODES.VALIDATION, '没有可更新的字段。', 422);
    columns.push("updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now')");
    await db.prepare(`UPDATE ${table} SET ${columns.join(', ')} WHERE id = ?`).bind(...binds, Number(current.id)).run();
    if (value.slug && value.slug !== slug) {
      await db.prepare(`SELECT id FROM ${table} WHERE slug = ?`).bind(value.slug).first();
    }
    const updated = await db.prepare(`SELECT * FROM ${table} WHERE id = ?`).bind(Number(current.id)).first();
    return json(success(mapRow(updated)));
  } catch (caught) {
    if (String(caught?.message || '').includes('UNIQUE')) return error(ERROR_CODES.VALIDATION, '名称或 slug 已存在。', 409);
    return serverError();
  }
}
