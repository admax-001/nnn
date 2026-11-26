'use strict';
import { json, isSameOrigin, makeSessionCookie, readRateLimited, verifyPassword } from './_auth.js';

export async function onRequest({ request, env }) {
  if (request.method === 'GET') {
    if (!isSameOrigin(request)) return json({ error: '只允许本站访问。' }, 403);
    return json({ authenticated: await (await import('./_auth.js')).hasEditorSession(request, env) });
  }
  if (request.method !== 'POST') return json({ error: '仅支持 GET 和 POST。' }, 405, { Allow: 'GET, POST' });
  if (!isSameOrigin(request)) return json({ error: '只接受本站同源请求。' }, 403);
  if (readRateLimited(request, 'editor-login', 8)) return json({ error: '尝试次数过多，请一分钟后重试。' }, 429);
  if (!env.EDITOR_PASSWORD || !env.EDITOR_SESSION_SECRET) return json({ error: '编辑器尚未配置管理员密码和会话密钥。' }, 503);
  let body;
  try { body = await request.json(); } catch (_) { return json({ error: '请求格式无效。' }, 400); }
  if (typeof body?.password !== 'string' || body.password.length > 512 || !await verifyPassword(body.password, env.EDITOR_PASSWORD)) {
    return json({ error: '密码不正确。' }, 401);
  }
  return json({ authenticated: true }, 200, { 'Set-Cookie': await makeSessionCookie(env, request) });
}
