import { analyzeContentRequest } from '../server-analyzer.mjs';
import { getAdminSession } from '../functions/api/v1/auth/_auth.js';

import * as fnAdminStats from '../functions/api/admin/stats.js';
import * as fnChat from '../functions/api/chat.js';
import * as fnEditorPosts from '../functions/api/editor/posts.js';
import * as fnEditorSession from '../functions/api/editor/session.js';
import * as fnV1AdminAnnouncement from '../functions/api/v1/admin/announcement.js';
import * as fnV1AdminFriends from '../functions/api/v1/admin/friends.js';
import * as fnV1AdminFriendById from '../functions/api/v1/admin/friends/[id].js';
import * as fnV1AdminGithubSync from '../functions/api/v1/admin/github-sync.js';
import * as fnV1AdminManage from '../functions/api/v1/admin/manage/[resource].js';
import * as fnV1AdminManageById from '../functions/api/v1/admin/manage/[resource]/[id].js';
import * as fnV1AdminPosts from '../functions/api/v1/admin/posts.js';
import * as fnV1AdminPostBySlug from '../functions/api/v1/admin/posts/[slug].js';
import * as fnV1AdminSkills from '../functions/api/v1/admin/skills.js';
import * as fnV1AdminSkillById from '../functions/api/v1/admin/skills/[id].js';
import * as fnV1AdminStatsOverview from '../functions/api/v1/admin/stats/overview.js';
import * as fnV1AdminTerms from '../functions/api/v1/admin/terms/[resource].js';
import * as fnV1AdminTermBySlug from '../functions/api/v1/admin/terms/[resource]/[slug].js';
import * as fnV1AdminWorkspace from '../functions/api/v1/admin/workspace.js';
import * as fnV1Announcement from '../functions/api/v1/announcement.js';
import * as fnV1AuthBootstrap from '../functions/api/v1/auth/bootstrap.js';
import * as fnV1AuthLogin from '../functions/api/v1/auth/login.js';
import * as fnV1AuthLogout from '../functions/api/v1/auth/logout.js';
import * as fnV1AuthMe from '../functions/api/v1/auth/me.js';
import * as fnV1AuthStatus from '../functions/api/v1/auth/status.js';
import * as fnV1CanvasData from '../functions/api/v1/canvas/data.js';
import * as fnV1Friends from '../functions/api/v1/friends.js';
import * as fnV1FriendsPublic from '../functions/api/v1/friends-public.js';
import * as fnV1Posts from '../functions/api/v1/posts.js';
import * as fnV1PostBySlug from '../functions/api/v1/posts/[slug].js';
import * as fnV1Read from '../functions/api/v1/read.js';
import * as fnV1Skills from '../functions/api/v1/skills.js';
import * as fnV1Terms from '../functions/api/v1/terms/[resource].js';
import * as fnV1Workspace from '../functions/api/v1/workspace.js';

const STATIC_ROUTES = new Map([
  ['/api/admin/stats', fnAdminStats],
  ['/api/chat', fnChat],
  ['/api/editor/posts', fnEditorPosts],
  ['/api/editor/session', fnEditorSession],
  ['/api/v1/admin/announcement', fnV1AdminAnnouncement],
  ['/api/v1/admin/friends', fnV1AdminFriends],
  ['/api/v1/admin/github-sync', fnV1AdminGithubSync],
  ['/api/v1/admin/posts', fnV1AdminPosts],
  ['/api/v1/admin/skills', fnV1AdminSkills],
  ['/api/v1/admin/stats/overview', fnV1AdminStatsOverview],
  ['/api/v1/admin/workspace', fnV1AdminWorkspace],
  ['/api/v1/announcement', fnV1Announcement],
  ['/api/v1/auth/bootstrap', fnV1AuthBootstrap],
  ['/api/v1/auth/login', fnV1AuthLogin],
  ['/api/v1/auth/logout', fnV1AuthLogout],
  ['/api/v1/auth/me', fnV1AuthMe],
  ['/api/v1/auth/status', fnV1AuthStatus],
  ['/api/v1/canvas/data', fnV1CanvasData],
  ['/api/v1/friends', fnV1Friends],
  ['/api/v1/friends-public', fnV1FriendsPublic],
  ['/api/v1/posts', fnV1Posts],
  ['/api/v1/read', fnV1Read],
  ['/api/v1/skills', fnV1Skills],
  ['/api/v1/workspace', fnV1Workspace],
]);

const DYNAMIC_ROUTES = [
  { regex: /^\/api\/v1\/admin\/friends\/([^/]+)$/, keys: ['id'], mod: fnV1AdminFriendById },
  { regex: /^\/api\/v1\/admin\/manage\/([^/]+)\/([^/]+)$/, keys: ['resource', 'id'], mod: fnV1AdminManageById },
  { regex: /^\/api\/v1\/admin\/manage\/([^/]+)$/, keys: ['resource'], mod: fnV1AdminManage },
  { regex: /^\/api\/v1\/admin\/posts\/([^/]+)$/, keys: ['slug'], mod: fnV1AdminPostBySlug },
  { regex: /^\/api\/v1\/admin\/skills\/([^/]+)$/, keys: ['id'], mod: fnV1AdminSkillById },
  { regex: /^\/api\/v1\/admin\/terms\/([^/]+)\/([^/]+)$/, keys: ['resource', 'slug'], mod: fnV1AdminTermBySlug },
  { regex: /^\/api\/v1\/admin\/terms\/([^/]+)$/, keys: ['resource'], mod: fnV1AdminTerms },
  { regex: /^\/api\/v1\/posts\/([^/]+)$/, keys: ['slug'], mod: fnV1PostBySlug },
  { regex: /^\/api\/v1\/terms\/([^/]+)$/, keys: ['resource'], mod: fnV1Terms },
];

const BOOT_TIME_MS = Date.now();

function jsonResponse(payload, status = 200) {
  return new Response(JSON.stringify(payload), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
    },
  });
}

function isSameOrigin(request) {
  const originHeader = request.headers.get('origin');
  if (!originHeader) return true;
  try {
    const originHost = new URL(originHeader).host;
    const reqHost = (request.headers.get('x-forwarded-host') || request.headers.get('host') || new URL(request.url).host)
      .split(',')[0]
      .trim();
    return Boolean(originHost && reqHost && originHost === reqHost);
  } catch {
    return false;
  }
}

async function ensureAnalysesTable(db) {
  if (!db) return;
  await db.prepare(`
    CREATE TABLE IF NOT EXISTS content_analyses (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      mode TEXT NOT NULL DEFAULT 'text',
      content_type TEXT NOT NULL DEFAULT 'article',
      source_url TEXT NOT NULL DEFAULT '',
      title TEXT NOT NULL,
      summary TEXT NOT NULL DEFAULT '',
      overall_verdict TEXT NOT NULL DEFAULT '',
      auth_score INTEGER NOT NULL DEFAULT 0,
      time_score INTEGER NOT NULL DEFAULT 0,
      acc_score INTEGER NOT NULL DEFAULT 0,
      result_json TEXT NOT NULL,
      source_meta_json TEXT NOT NULL DEFAULT '{}',
      created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
    )
  `).run();
}

function matchDynamicRoute(pathname) {
  for (const route of DYNAMIC_ROUTES) {
    const m = pathname.match(route.regex);
    if (!m) continue;
    const params = {};
    route.keys.forEach((key, idx) => {
      try { params[key] = decodeURIComponent(m[idx + 1]); }
      catch { params[key] = m[idx + 1]; }
    });
    return { mod: route.mod, params };
  }
  return null;
}

async function handleApiRequest(request, env, ctx, url) {
  const pathname = url.pathname.replace(/\/+$/, '') || '/';
  const method = request.method.toUpperCase();

  if (pathname === '/api/health') {
    return jsonResponse({ ok: true, mode: 'cloudflare-worker-d1' }, 200);
  }

  if (pathname === '/api/v1/analyze' && method === 'POST') {
    if (!isSameOrigin(request)) {
      return jsonResponse({ code: 403001, message: '仅允许本站同源请求。', data: null }, 403);
    }
    try {
      const contentLen = Number(request.headers.get('content-length') || 0);
      if (contentLen > 8 * 1024 * 1024) {
        return jsonResponse({ code: 413001, message: '上传内容过大，请控制视频截图或图片在 6MB 以内。', data: null }, 413);
      }
      let body;
      try {
        body = await request.json();
      } catch {
        return jsonResponse({ code: 400001, message: '请求 JSON 格式无效。', data: null }, 400);
      }
      const apiKey = env?.GEMINI_API_KEY || env?.GOOGLE_API_KEY || '';
      const analyzed = await analyzeContentRequest(body, { apiKey });
      const r = analyzed.result;
      let savedId = null;
      let createdAt = new Date().toISOString();
      if (env?.DB) {
        await ensureAnalysesTable(env.DB);
        const info = await env.DB.prepare(`
          INSERT INTO content_analyses (
            mode, content_type, source_url, title, summary, overall_verdict,
            auth_score, time_score, acc_score, result_json, source_meta_json
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        `).bind(
          analyzed.mode,
          r.contentType,
          analyzed.sourceUrl,
          r.title,
          r.summary,
          r.overallVerdict,
          r.authenticity.score,
          r.timeliness.score,
          r.accuracy.score,
          JSON.stringify(r),
          JSON.stringify(analyzed.sourceMeta || {})
        ).run();
        savedId = Number(info?.meta?.last_row_id || 0) || null;
        if (savedId) {
          const saved = await env.DB.prepare('SELECT id, created_at FROM content_analyses WHERE id = ?').bind(savedId).first();
          if (saved?.created_at) createdAt = saved.created_at;
        }
      }
      return jsonResponse({
        code: 0,
        message: 'ok',
        data: {
          id: savedId,
          createdAt,
          mode: analyzed.mode,
          sourceUrl: analyzed.sourceUrl,
          sourceMeta: analyzed.sourceMeta,
          fetchWarning: analyzed.fetchWarning,
          result: r,
        },
      }, 200);
    } catch (err) {
      const status = Number(err?.status) || 500;
      return jsonResponse({
        code: Number(err?.code) || status,
        message: err?.message || '分析请求处理失败，请稍后重试。',
        data: err?.meta || null,
      }, status);
    }
  }

  if (pathname === '/api/v1/analyses' && method === 'GET') {
    if (!env?.DB) return jsonResponse({ code: 0, message: 'ok', data: { items: [] } }, 200);
    try {
      await ensureAnalysesTable(env.DB);
      const res = await env.DB.prepare(`
        SELECT id, mode, content_type, source_url, title, summary, overall_verdict,
               auth_score, time_score, acc_score, created_at
        FROM content_analyses
        ORDER BY id DESC
        LIMIT 30
      `).all();
      return jsonResponse({
        code: 0,
        message: 'ok',
        data: {
          items: (res?.results || []).map(row => ({
            id: Number(row.id),
            mode: row.mode,
            contentType: row.content_type,
            sourceUrl: row.source_url,
            title: row.title,
            summary: row.summary,
            overallVerdict: row.overall_verdict,
            authScore: Number(row.auth_score),
            timeScore: Number(row.time_score),
            accScore: Number(row.acc_score),
            createdAt: row.created_at,
          })),
        },
      }, 200);
    } catch {
      return jsonResponse({ code: 500, message: '读取历史记录失败。', data: null }, 500);
    }
  }

  const analysisDetailMatch = pathname.match(/^\/api\/v1\/analyses\/(\d+)$/);
  if (analysisDetailMatch) {
    const id = Number(analysisDetailMatch[1]);
    if (!env?.DB) return jsonResponse({ code: 404, message: '未找到该核查记录。', data: null }, 404);
    await ensureAnalysesTable(env.DB);
    if (method === 'GET') {
      const row = await env.DB.prepare('SELECT * FROM content_analyses WHERE id = ? LIMIT 1').bind(id).first();
      if (!row) return jsonResponse({ code: 404, message: '未找到该核查记录。', data: null }, 404);
      let result = null;
      let sourceMeta = null;
      try { result = JSON.parse(row.result_json); } catch {}
      try { sourceMeta = JSON.parse(row.source_meta_json || 'null'); } catch {}
      return jsonResponse({
        code: 0,
        message: 'ok',
        data: {
          id: Number(row.id),
          mode: row.mode,
          sourceUrl: row.source_url,
          sourceMeta,
          createdAt: row.created_at,
          result,
        },
      }, 200);
    }
    if (method === 'DELETE') {
      if (!isSameOrigin(request)) {
        return jsonResponse({ code: 403001, message: '仅允许本站同源请求。', data: null }, 403);
      }
      await env.DB.prepare('DELETE FROM content_analyses WHERE id = ?').bind(id).run();
      return jsonResponse({ code: 0, message: 'ok', data: { id, deleted: true } }, 200);
    }
  }

  if (pathname === '/api/v1/admin/system-status' && method === 'GET') {
    if (!isSameOrigin(request)) {
      return jsonResponse({ code: 403001, message: '只允许本站同源请求。', data: null }, 403);
    }
    const user = await getAdminSession(request, env);
    if (!user) return jsonResponse({ code: 401, message: '请先登录管理员账号。', data: null }, 401);
    const safeCount = async sql => {
      if (!env?.DB) return 0;
      try {
        const row = await env.DB.prepare(sql).first();
        return Number(row?.count || 0);
      } catch { return 0; }
    };
    await ensureAnalysesTable(env?.DB);
    return jsonResponse({
      code: 0,
      message: 'ok',
      data: {
        hasGeminiKey: Boolean(env?.GEMINI_API_KEY || env?.GOOGLE_API_KEY),
        hasGithubSync: Boolean(env?.GITHUB_TOKEN && env?.GITHUB_OWNER && env?.GITHUB_REPO),
        hasDeployHook: Boolean(env?.CLOUDFLARE_PAGES_DEPLOY_HOOK),
        nodeVersion: 'cloudflare-workers',
        uptimeSec: Math.round((Date.now() - BOOT_TIME_MS) / 1000),
        counts: {
          analyses: await safeCount('SELECT COUNT(*) AS count FROM content_analyses'),
          postsPublished: await safeCount("SELECT COUNT(*) AS count FROM posts WHERE type = 'post' AND deleted_at IS NULL AND draft = 0"),
          postsDraft: await safeCount("SELECT COUNT(*) AS count FROM posts WHERE type = 'post' AND deleted_at IS NULL AND draft = 1"),
          postsTrash: await safeCount("SELECT COUNT(*) AS count FROM posts WHERE type = 'post' AND deleted_at IS NOT NULL"),
          categories: await safeCount('SELECT COUNT(*) AS count FROM categories'),
          tags: await safeCount('SELECT COUNT(*) AS count FROM tags'),
          friends: await safeCount('SELECT COUNT(*) AS count FROM friends'),
          skills: await safeCount('SELECT COUNT(*) AS count FROM skills'),
        },
      },
    }, 200);
  }

  let matched = null;
  if (STATIC_ROUTES.has(pathname)) {
    matched = { mod: STATIC_ROUTES.get(pathname), params: {} };
  } else {
    matched = matchDynamicRoute(pathname);
  }
  if (!matched) {
    return jsonResponse({ code: 404, message: 'API route not found', data: null }, 404);
  }

  const methodKey = `onRequest${method.charAt(0)}${method.slice(1).toLowerCase()}`;
  const handler = matched.mod[methodKey] || matched.mod.onRequest;
  if (typeof handler !== 'function') {
    return jsonResponse({ code: 405, message: 'Method not allowed', data: null }, 405);
  }

  const context = {
    request,
    env,
    params: matched.params,
    data: {},
    waitUntil: promise => ctx?.waitUntil?.(promise),
    next: () => env.ASSETS.fetch(request),
  };
  return handler(context);
}

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    if (url.pathname.startsWith('/api/')) {
      return handleApiRequest(request, env, ctx, url);
    }
    if (env?.ASSETS && typeof env.ASSETS.fetch === 'function') {
      return env.ASSETS.fetch(request);
    }
    return new Response('Assets binding missing', { status: 500 });
  },
};
