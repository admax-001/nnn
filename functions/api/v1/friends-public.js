'use strict';
import { collection } from './admin/_crud.js';
import { ERROR_CODES, success } from './_contract.js';
import { error, json, methodNotAllowed, requireDb, serverError } from './auth/_auth.js';
export async function onRequest({ request, env }) {
  if (request.method !== 'GET') return methodNotAllowed('GET');
  try {
    const rows = await requireDb(env).prepare('SELECT name,avatar,description,url FROM friends WHERE enabled = 1 ORDER BY sort_order,id').all();
    return json(success({ items: (rows.results || []).map(row => ({ name: row.name, avatar: row.avatar, desc: row.description, url: row.url })) }), 200, { 'Cache-Control': 'public, max-age=60' });
  } catch (_) { return serverError(); }
}
