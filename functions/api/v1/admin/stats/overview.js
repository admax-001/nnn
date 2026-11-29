'use strict';

import { ERROR_CODES } from '../../_contract.js';
import { error, getAdminSession, json, methodNotAllowed, requireDb, sameOrigin, serverError } from '../../auth/_auth.js';

function utcDate(daysAgo = 0) {
  const date = new Date();
  date.setUTCDate(date.getUTCDate() - daysAgo);
  return date.toISOString().slice(0, 10);
}

export async function onRequest({ request, env }) {
  if (request.method !== 'GET') return methodNotAllowed('GET');
  if (!sameOrigin(request)) return error(ERROR_CODES.FORBIDDEN, '只允许本站同源请求。', 403);

  try {
    const user = await getAdminSession(request, env);
    if (!user) return error(ERROR_CODES.UNAUTHORIZED, '请先登录管理员账号。', 401);
    const db = requireDb(env);
    const rangeValue = Number(new URL(request.url).searchParams.get('range') || 7);
    const range = rangeValue === 30 ? 30 : 7;
    const today = utcDate();
    const from = utcDate(range - 1);

    const [onlineRow, visitorsToday, apiToday, postTotals, pageCount, commentTotals, friendCount, userCount, categories, visitorTrend, apiTrend] = await Promise.all([
      db.prepare("SELECT COUNT(DISTINCT ip_hash) AS count FROM visitors WHERE last_seen >= strftime('%Y-%m-%dT%H:%M:%fZ', 'now', '-5 minutes')").first(),
      db.prepare('SELECT COUNT(DISTINCT ip_hash) AS count FROM visitors WHERE date = ?').bind(today).first(),
      db.prepare('SELECT calls FROM api_stats WHERE date = ?').bind(today).first(),
      db.prepare(`SELECT
        SUM(CASE WHEN draft = 0 THEN 1 ELSE 0 END) AS published,
        SUM(CASE WHEN draft = 1 THEN 1 ELSE 0 END) AS drafts,
        COALESCE(SUM(length(content_md)), 0) AS characters,
        COALESCE(SUM(read_count), 0) AS reads,
        COALESCE(SUM(like_count), 0) AS likes
        FROM posts`).first(),
      db.prepare('SELECT COUNT(*) AS count FROM pages').first(),
      db.prepare("SELECT COUNT(*) AS total, SUM(CASE WHEN status = 'pending' THEN 1 ELSE 0 END) AS pending FROM comments").first(),
      db.prepare('SELECT COUNT(*) AS count FROM friends WHERE enabled = 1').first(),
      db.prepare('SELECT COUNT(*) AS count FROM admin_users WHERE is_admin = 1').first(),
      db.prepare(`SELECT tag.value AS name, COUNT(*) AS count
        FROM posts, json_each(posts.tags) AS tag
        WHERE posts.draft = 0 AND tag.type = 'text'
        GROUP BY tag.value ORDER BY count DESC, name COLLATE NOCASE LIMIT 12`).all(),
      db.prepare('SELECT date, COUNT(DISTINCT ip_hash) AS count FROM visitors WHERE date >= ? GROUP BY date').bind(from).all(),
      db.prepare('SELECT date, calls AS count FROM api_stats WHERE date >= ?').bind(from).all(),
    ]);

    const visitorByDate = new Map((visitorTrend.results || []).map(row => [row.date, Number(row.count || 0)]));
    const apiByDate = new Map((apiTrend.results || []).map(row => [row.date, Number(row.count || 0)]));
    const dates = Array.from({ length: range }, (_, index) => utcDate(range - index - 1));
    const categoryMap = Object.fromEntries((categories.results || []).map(row => [String(row.name), Number(row.count || 0)]));
    const published = Number(postTotals?.published || 0);
    const pages = Number(pageCount?.count || 0);
    const comments = Number(commentTotals?.total || 0);
    const pending = Number(commentTotals?.pending || 0);
    const visitors = Number(visitorsToday?.count || 0);
    const apiCalls = Number(apiToday?.calls || 0);

    const payload = {
      overview: {
        online: Number(onlineRow?.count || 0),
        visits: visitors,
        views: apiCalls,
        change: 0,
      },
      stats: [
        ['▧', '页面', pages],
        ['▦', '分类 / 标签', Object.keys(categoryMap).length],
        ['▱', '全部评论', comments],
        ['◷', '待审核评论', pending],
        ['▤', '已发布文章', published],
        ['♙', '今日访客', visitors],
        ['↗', '今日 API 调用', apiCalls],
        ['¶', '文章字符数', Number(postTotals?.characters || 0)],
        ['◉', '累计阅读量', Number(postTotals?.reads || 0)],
        ['♡', '文章点赞', Number(postTotals?.likes || 0)],
        ['⌁', '友链', Number(friendCount?.count || 0)],
        ['♙', '管理员', Number(userCount?.count || 0)],
      ],
      categories: categoryMap,
      trend: {
        visits: dates.map(date => visitorByDate.get(date) || 0),
        views: dates.map(date => apiByDate.get(date) || 0),
      },
      meta: {
        source: 'd1',
        generatedAt: new Date().toISOString(),
        range,
        trendLabels: { visits: '访客数', views: 'API 调用' },
      },
    };
    return json({ code: 0, message: 'ok', data: payload }, 200, {
      'Cache-Control': 'no-store',
    });
  } catch (_) {
    return serverError();
  }
}
