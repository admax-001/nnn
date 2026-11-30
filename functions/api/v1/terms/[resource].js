'use strict';

import { success } from '../_contract.js';
import { json, methodNotAllowed, requireDb, serverError } from '../auth/_auth.js';

export async function onRequest({ request, env, params }) {
  if (request.method !== 'GET') return methodNotAllowed('GET');
  const resource = params?.resource;
  if (!['categories', 'tags'].includes(resource)) return new Response(JSON.stringify({ code: 404001, message: '资源不存在。', data: null }), { status: 404, headers: { 'Content-Type': 'application/json; charset=utf-8' } });
  try {
    const db = requireDb(env);
    const table = resource;
    const rows = await db.prepare(`SELECT slug,name,description,sort_order FROM ${table} WHERE enabled=1 ORDER BY sort_order ASC,name COLLATE NOCASE ASC`).all();
    return json(success({ items: (rows.results || []).map(row => ({ slug: row.slug, name: row.name, description: row.description, sortOrder: Number(row.sort_order) })) }), 200, { 'Cache-Control': 'public, max-age=60' });
  } catch (_) { return serverError(); }
}
