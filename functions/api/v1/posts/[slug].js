'use strict';
import { ERROR_CODES, success } from '../_contract.js';
import { error, json, methodNotAllowed, requireDb, serverError } from '../auth/_auth.js';
export async function onRequest({ request, env, params }) {
  if (request.method !== 'GET') return methodNotAllowed('GET');
  try {
    const db = requireDb(env);
    const row = await db.prepare('SELECT slug,type,title,summary,content_md,tags,published_at,minutes,read_count FROM posts WHERE slug = ? AND draft = 0 AND deleted_at IS NULL AND (scheduled_at IS NULL OR scheduled_at <= ?) LIMIT 1').bind(params?.slug || '', new Date().toISOString()).first();
    if (!row) return error(ERROR_CODES.NOT_FOUND, '文章不存在。', 404);
    let tags = []; try { tags = JSON.parse(row.tags || '[]'); } catch (_) {}
    return json(success({ slug: row.slug, type: row.type, title: row.title, summary: row.summary, markdown: row.content_md, tags, date: row.published_at || '', minutes: Number(row.minutes), url: `/blog/${row.slug}/`, readCount: Number(row.read_count) }), 200, { 'Cache-Control': 'public, max-age=60' });
  } catch (_) { return serverError(); }
}
