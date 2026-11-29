'use strict';

import { ERROR_CODES } from '../_contract.js';
import { compareSecret, createSessionCookie, error, hashPassword, json, methodNotAllowed, parseJson, requireDb, sameOrigin, serverError } from './_auth.js';

export async function onRequest({ request, env }) {
  if (request.method !== 'POST') return methodNotAllowed('POST');
  if (!sameOrigin(request)) return error(ERROR_CODES.FORBIDDEN, '只允许本站同源请求。', 403);
  if (!env?.ADMIN_BOOTSTRAP_TOKEN || !env?.ADMIN_SESSION_SECRET || env.ADMIN_SESSION_SECRET.length < 32) {
    return error(ERROR_CODES.SERVER_ERROR, '管理员初始化尚未配置必要的服务端密钥。', 503);
  }
  const bearer = request.headers.get('Authorization') || '';
  const token = bearer.startsWith('Bearer ') ? bearer.slice(7) : '';
  if (!await compareSecret(token, env.ADMIN_BOOTSTRAP_TOKEN)) {
    return error(ERROR_CODES.FORBIDDEN, '初始化授权无效。', 403);
  }

  let body;
  try { body = await parseJson(request); } catch (_) {
    return error(ERROR_CODES.VALIDATION, '请求 JSON 无效或过大。', 400);
  }
  const username = typeof body?.username === 'string' ? body.username.trim() : '';
  const password = typeof body?.password === 'string' ? body.password : '';
  if (!/^[a-zA-Z0-9._-]{3,48}$/.test(username) || password.length < 6 || password.length > 256) {
    return error(ERROR_CODES.VALIDATION, '用户名需为 3–48 位英文、数字、点、下划线或连字符；密码需为 6–256 个字符。', 422, {
      fields: { username: 'invalid format or length', password: 'invalid length' },
    });
  }

  try {
    const db = requireDb(env);
    const existing = await db.prepare('SELECT id FROM admin_users WHERE is_admin = 1 LIMIT 1').first();
    if (existing) return error(ERROR_CODES.FORBIDDEN, '管理员已初始化；初始化接口只能使用一次。', 409);
    const passwordHash = await hashPassword(password);
    const result = await db.prepare('INSERT INTO admin_users (username, password_hash, is_admin) VALUES (?, ?, 1)')
      .bind(username, passwordHash).run();
    const user = { id: Number(result.meta?.last_row_id), username };
    return json({ code: 0, message: 'ok', data: { id: user.id, username: user.username } }, 201, {
      'Set-Cookie': await createSessionCookie(env, request, user),
    });
  } catch (error) {
    if (String(error?.message || '').includes('UNIQUE')) return errorResponse();
    return serverError();
  }
}

function errorResponse() {
  return error(ERROR_CODES.FORBIDDEN, '管理员已初始化；初始化接口只能使用一次。', 409);
}
