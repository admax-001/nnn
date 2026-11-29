'use strict';

import { ERROR_CODES } from '../_contract.js';
import { createSessionCookie, error, isLoginRateLimited, json, methodNotAllowed, parseJson, requireDb, sameOrigin, serverError, verifyPassword } from './_auth.js';

export async function onRequest({ request, env }) {
  if (request.method !== 'POST') return methodNotAllowed('POST');
  if (!sameOrigin(request)) return error(ERROR_CODES.FORBIDDEN, '只允许本站同源请求。', 403);
  if (!env?.ADMIN_SESSION_SECRET || env.ADMIN_SESSION_SECRET.length < 32) {
    return error(ERROR_CODES.SERVER_ERROR, '管理员会话密钥尚未配置。', 503);
  }

  let body;
  try { body = await parseJson(request); } catch (_) {
    return error(ERROR_CODES.VALIDATION, '请求 JSON 无效或过大。', 400);
  }
  const username = typeof body?.username === 'string' ? body.username.trim() : '';
  const password = typeof body?.password === 'string' ? body.password : '';
  if (!username || username.length > 48 || !password || password.length > 256) {
    return error(ERROR_CODES.VALIDATION, '用户名或密码格式无效。', 422, { fields: { username: 'required, max 48', password: 'required, max 256' } });
  }

  try {
    const db = requireDb(env);
    if (await isLoginRateLimited(request, env)) {
      return error(ERROR_CODES.RATE_LIMITED, '登录尝试次数过多，请 15 分钟后重试。', 429, null, { 'Retry-After': '900' });
    }
    const user = await db.prepare('SELECT id, username, password_hash FROM admin_users WHERE username = ? AND is_admin = 1 LIMIT 1').bind(username).first();
    if (!user || !await verifyPassword(password, user.password_hash)) {
      return error(ERROR_CODES.UNAUTHORIZED, '用户名或密码不正确。', 401);
    }
    return json({ code: 0, message: 'ok', data: { id: Number(user.id), username: user.username } }, 200, {
      'Set-Cookie': await createSessionCookie(env, request, user),
    });
  } catch (_) { return serverError(); }
}
