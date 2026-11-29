'use strict';
import { ERROR_CODES, success } from './_contract.js';
import { error, json, methodNotAllowed, requireDb, serverError } from './auth/_auth.js';
export async function onRequest({ request, env }) {
  if (request.method !== 'GET') return methodNotAllowed('GET');
  try {
    const row = await requireDb(env).prepare("SELECT value FROM settings WHERE key='announcement'").first();
    let announcement = { id: 'announcement', text: '', enabled: false };
    if (row?.value) { try { const parsed = JSON.parse(row.value); announcement = { ...announcement, ...parsed }; } catch (_) { announcement.text = row.value; } }
    return json(success(announcement), 200, { 'Cache-Control': 'public, max-age=60' });
  } catch (_) { return serverError(); }
}
