'use strict';
import { ERROR_CODES, success } from './_contract.js';
import { error, json, methodNotAllowed, requireDb, serverError } from './auth/_auth.js';
export async function onRequest({ request, env }) {
  if (request.method !== 'GET') return methodNotAllowed('GET');
  try {
    const rows = await requireDb(env).prepare("SELECT name,command,description,category,state FROM skills WHERE enabled=1 ORDER BY sort_order,id").all();
    const items = (rows.results || []).map(row => ({ name: row.name, command: row.command, desc: row.description, category: row.category, state: row.state }));
    return json(success({ items }), 200, { 'Cache-Control': 'public, max-age=60' });
  } catch (_) { return serverError(); }
}
