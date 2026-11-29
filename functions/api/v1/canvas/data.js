'use strict';

import { ERROR_CODES, success } from '../_contract.js';
import { error, json, methodNotAllowed, requireDb, serverError } from '../auth/_auth.js';
export async function onRequest({ request, env }) {
  if (request.method !== 'GET') return methodNotAllowed('GET');
  try {
    const db = requireDb(env);
    const url = new URL(request.url);
    const slug = url.searchParams.get('slug');
    const query = "SELECT slug, type, title, summary, tags, published_at, minutes, read_count FROM posts WHERE type='post' AND draft=0 AND deleted_at IS NULL AND (scheduled_at IS NULL OR scheduled_at <= ?)";
    const rows = slug
      ? { results: [await db.prepare(`${query} AND slug = ? LIMIT 1`).bind(new Date().toISOString(), slug).first()].filter(Boolean) }
      : await db.prepare(`${query} ORDER BY COALESCE(published_at, updated_at) DESC LIMIT 100`).bind(new Date().toISOString()).all();
    const posts = (rows.results || []).map(row => {
      let tags = []; try { tags = JSON.parse(row.tags || '[]'); } catch (_) {}
      return { slug: row.slug, type: row.type, title: row.title, summary: row.summary, tags, date: row.published_at || '', minutes: Number(row.minutes), url: `/blog/${row.slug}/`, readCount: Number(row.read_count) };
    });
    const tagCounts = new Map();
    for (const post of posts) for (const tag of post.tags) tagCounts.set(tag, (tagCounts.get(tag) || 0) + 1);
    const nodes = [...tagCounts.entries()].map(([label, count], index) => ({ id: `tag:${label}`, type: 'tag', label, count, x: 70 + index * 205, y: 42 }));
    for (const [index, post] of posts.entries()) nodes.push({ id: `post:${post.slug}`, type: 'post', title: post.title, summary: post.summary, tags: post.tags, date: post.date, minutes: post.minutes, url: post.url, x: 80 + (index % 3) * 330, y: 140 + Math.floor(index / 3) * 250 });
    const edges = posts.flatMap(post => post.tags.map(tag => ({ from: `tag:${tag}`, to: `post:${post.slug}` })));
    return json(success({ nodes, edges, posts }), 200, { 'Cache-Control': 'public, max-age=60' });
  } catch (_) { return serverError(); }
}
