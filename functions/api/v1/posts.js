'use strict';

import { ERROR_CODES, pageData, success } from './_contract.js';
import { error, json, methodNotAllowed, requireDb, serverError } from './auth/_auth.js';

export async function onRequest({ request, env }) {
  if (request.method !== 'GET') return methodNotAllowed('GET');
  try {
    const db = requireDb(env);
    const url = new URL(request.url);
    const page = Math.max(1, Math.min(100000, Number(url.searchParams.get('page') || 1)));
    const pageSize = Math.max(1, Math.min(100, Number(url.searchParams.get('page_size') || 20)));
    const [rows, count] = await Promise.all([
      db.prepare('SELECT slug,type,title,summary,tags,published_at,minutes,read_count FROM posts WHERE draft = 0 AND deleted_at IS NULL AND (scheduled_at IS NULL OR scheduled_at <= ?) ORDER BY COALESCE(published_at,updated_at) DESC LIMIT ? OFFSET ?').bind(new Date().toISOString(), pageSize, (page - 1) * pageSize).all(),
      db.prepare('SELECT COUNT(*) AS total FROM posts WHERE draft = 0 AND deleted_at IS NULL AND (scheduled_at IS NULL OR scheduled_at <= ?)').bind(new Date().toISOString()).first(),
    ]);
    const items = (rows.results || []).map(row => {
      let tags = []; try { tags = JSON.parse(row.tags || '[]'); } catch (_) {}
      return { slug: row.slug, type: row.type, title: row.title, summary: row.summary, tags, date: row.published_at || '', minutes: Number(row.minutes), url: `/blog/${row.slug}/`, readCount: Number(row.read_count) };
    });
    return json(success(pageData(items, Number(count?.total || 0), page, pageSize)), 200, { 'Cache-Control': 'public, max-age=60' });
  } catch (_) { return serverError(); }
}
