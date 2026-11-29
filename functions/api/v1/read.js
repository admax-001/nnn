'use strict';

import { ERROR_CODES, success } from '../_contract.js';
import { error, json, methodNotAllowed, requireDb, serverError } from '../auth/_auth.js';

const encoder = new TextEncoder();
function utcDate() { return new Date().toISOString().slice(0, 10); }
async function visitorHash(request, secret) {
  const ip = request.headers.get('CF-Connecting-IP') || 'unknown';
  const key = await crypto.subtle.importKey('raw', encoder.encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const bytes = new Uint8Array(await crypto.subtle.sign('HMAC', key, encoder.encode(ip)));
  return [...bytes].map(value => value.toString(16).padStart(2, '0')).join('');
}

export async function onRequest({ request, env }) {
  if (request.method !== 'POST') return methodNotAllowed('POST');
  if (!env?.ADMIN_SESSION_SECRET || env.ADMIN_SESSION_SECRET.length < 32) return error(ERROR_CODES.SERVER_ERROR, '阅读统计尚未配置。', 503);
  let body;
  try {
    if (!String(request.headers.get('Content-Type') || '').toLowerCase().includes('application/json')) throw new Error();
    body = await request.json();
  } catch (_) { return error(ERROR_CODES.VALIDATION, '请求 JSON 无效。', 400); }
  const nodeId = typeof body?.nodeId === 'string' ? body.nodeId : '';
  const match = nodeId.match(/^post:([a-z0-9]+(?:-[a-z0-9]+)*)$/);
  if (!match) return error(ERROR_CODES.VALIDATION, 'nodeId 必须是 post:<slug>。', 422);
  try {
    const db = requireDb(env);
    const post = await db.prepare("SELECT slug FROM posts WHERE slug = ? AND type = 'post' AND draft = 0 AND deleted_at IS NULL AND (scheduled_at IS NULL OR scheduled_at <= ?) LIMIT 1").bind(match[1], new Date().toISOString()).first();
    if (!post) return error(ERROR_CODES.NOT_FOUND, '文章不存在。', 404);
    const hash = await visitorHash(request, env.ADMIN_SESSION_SECRET);
    const result = await db.prepare('INSERT OR IGNORE INTO post_reads (post_slug, ip_hash, date) VALUES (?, ?, ?)').bind(post.slug, hash, utcDate()).run();
    const counted = Number(result.meta?.changes || 0) === 1;
    if (counted) await db.prepare('UPDATE posts SET read_count = read_count + 1 WHERE slug = ?').bind(post.slug).run();
    await db.prepare("INSERT INTO api_stats (date, calls, unique_visitors) VALUES (?, 1, ?) ON CONFLICT(date) DO UPDATE SET calls = calls + 1").bind(utcDate(), counted ? 1 : 0).run();
    return json(success({ recorded: counted }), 202, { 'Cache-Control': 'no-store' });
  } catch (_) { return serverError(); }
}
