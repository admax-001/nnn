'use strict';

import { ERROR_CODES, success } from '../_contract.js';
import { error, getAdminSession, json, methodNotAllowed, parseJson, requireDb, sameOrigin, serverError } from '../auth/_auth.js';

const SETTING_KEY = 'announcement';
const MAX_TEXT_LENGTH = 1000;

function decode(value) {
  if (!value) return { id: SETTING_KEY, text: '', enabled: false };
  try {
    const parsed = JSON.parse(value);
    return {
      id: SETTING_KEY,
      text: typeof parsed.text === 'string' ? parsed.text : '',
      enabled: parsed.enabled === true,
      updatedAt: parsed.updatedAt || null,
    };
  } catch (_) {
    return { id: SETTING_KEY, text: String(value), enabled: Boolean(value) };
  }
}

export async function onRequest({ request, env }) {
  if (!sameOrigin(request)) return error(ERROR_CODES.FORBIDDEN, '只允许本站同源请求。', 403);
  const user = await getAdminSession(request, env);
  if (!user) return error(ERROR_CODES.UNAUTHORIZED, '请先登录管理员账号。', 401);
  if (!['GET', 'PUT'].includes(request.method)) return methodNotAllowed('GET, PUT');

  try {
    const db = requireDb(env);
    if (request.method === 'GET') {
      const row = await db.prepare('SELECT value, updated_at FROM settings WHERE key = ?').bind(SETTING_KEY).first();
      const value = decode(row?.value);
      if (row?.updated_at) value.updatedAt = row.updated_at;
      return json(success(value));
    }

    let body;
    try { body = await parseJson(request); } catch (_) {
      return error(ERROR_CODES.VALIDATION, '请求 JSON 无效或过大。', 400);
    }
    if (!body || typeof body !== 'object' || Array.isArray(body) || typeof body.text !== 'string' || typeof body.enabled !== 'boolean') {
      return error(ERROR_CODES.VALIDATION, 'text 必须是字符串，enabled 必须是布尔值。', 422);
    }
    const text = body.text.trim();
    if (text.length > MAX_TEXT_LENGTH) return error(ERROR_CODES.VALIDATION, `公告不能超过 ${MAX_TEXT_LENGTH} 个字符。`, 422);
    const value = JSON.stringify({ id: SETTING_KEY, text, enabled: body.enabled, updatedAt: new Date().toISOString() });
    await db.prepare(`INSERT INTO settings (key, value, updated_at) VALUES (?, ?, strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
      ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now')`).bind(SETTING_KEY, value).run();
    const saved = await db.prepare('SELECT value, updated_at FROM settings WHERE key = ?').bind(SETTING_KEY).first();
    const result = decode(saved?.value);
    if (saved?.updated_at) result.updatedAt = saved.updated_at;
    return json(success(result));
  } catch (_) { return serverError(); }
}
