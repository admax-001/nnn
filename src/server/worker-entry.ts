import { analyzeContentRequest } from '../../server-analyzer.mjs';
import { createPeanutApp } from './app';
import { processAnalysisQueueMessage, runScheduledMaintenance, type AnalysisQueueMessage } from './queue/jobs';
import { isSameOriginRequest } from './utils/security';
import type { PeanutEnv } from './env';

// Legacy Pages Functions imported for zero-downtime compatibility on /api/v1/posts, /canvas/data, /announcement, /skills
import * as fnV1Announcement from '../../functions/api/v1/announcement.js';
import * as fnV1CanvasData from '../../functions/api/v1/canvas/data.js';
import * as fnV1FriendsPublic from '../../functions/api/v1/friends-public.js';
import * as fnV1Posts from '../../functions/api/v1/posts.js';
import * as fnV1PostBySlug from '../../functions/api/v1/posts/[slug].js';
import * as fnV1Read from '../../functions/api/v1/read.js';
import * as fnV1Skills from '../../functions/api/v1/skills.js';
import * as fnV1Terms from '../../functions/api/v1/terms/[resource].js';
import * as fnV1Workspace from '../../functions/api/v1/workspace.js';

const LEGACY_STATIC = new Map<string, any>([
  ['/api/v1/announcement', fnV1Announcement],
  ['/api/v1/canvas/data', fnV1CanvasData],
  ['/api/v1/friends-public', fnV1FriendsPublic],
  ['/api/v1/posts', fnV1Posts],
  ['/api/v1/read', fnV1Read],
  ['/api/v1/skills', fnV1Skills],
  ['/api/v1/workspace', fnV1Workspace],
]);

function jsonResp(payload: unknown, status = 200): Response {
  return new Response(JSON.stringify(payload), {
    status,
    headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' },
  });
}

async function handleLegacy(request: Request, env: PeanutEnv, ctx: any): Promise<Response | null> {
  const url = new URL(request.url);
  const pathname = url.pathname.replace(/\/+$/, '') || '/';
  const method = request.method.toUpperCase();

  // Keep existing /api/v1/analyze & /api/v1/analyses routes working for Peanut frontend
  if (pathname === '/api/v1/analyze' && method === 'POST') {
    if (!isSameOriginRequest(request)) {
      return jsonResp({ code: 403001, message: '仅允许本站同源请求。', data: null }, 403);
    }
    try {
      const contentLength = Number(request.headers.get('content-length') || '0');
      const maxBodyBytes = 8 * 1024 * 1024;
      if (contentLength > maxBodyBytes) {
        return jsonResp({ code: 413001, message: '上传内容过大，请控制视频截图或图片在 6MB 以内。', data: null }, 413);
      }
      const rawText = await request.text();
      if (rawText.length > maxBodyBytes) {
        return jsonResp({ code: 413001, message: '上传内容过大，请控制视频截图或图片在 6MB 以内。', data: null }, 413);
      }
      let body: any = null;
      try {
        body = JSON.parse(rawText);
      } catch {
        return jsonResp({ code: 400001, message: '请求 JSON 格式无效。', data: null }, 400);
      }
      if (!body) return jsonResp({ code: 400001, message: '请求 JSON 格式无效。', data: null }, 400);
      const apiKey = env?.GEMINI_API_KEY || env?.GOOGLE_API_KEY || '';
      const analyzed = await analyzeContentRequest(body, { apiKey });
      const r = analyzed.result;
      let savedId: number | null = null;
      const createdAt = new Date().toISOString();
      if (env?.DB) {
        const info = await env.DB.prepare(
          `INSERT INTO content_analyses (mode, content_type, source_url, title, summary, overall_verdict, auth_score, time_score, acc_score, result_json, source_meta_json)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
        )
          .bind(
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
          )
          .run();
        savedId = Number(info.meta?.last_row_id || 0) || null;
      }
      return jsonResp({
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
      });
    } catch (err: any) {
      const status = Number(err?.status) || 500;
      return jsonResp({ code: Number(err?.code) || status, message: err?.message || '分析请求处理失败。', data: err?.meta || null }, status);
    }
  }

  if (pathname === '/api/v1/analyses' && method === 'GET') {
    const res = await env.DB.prepare(
      'SELECT id, mode, content_type, source_url, title, summary, overall_verdict, auth_score, time_score, acc_score, created_at FROM content_analyses ORDER BY id DESC LIMIT 30'
    )
      .all<Record<string, any>>()
      .catch(() => ({ results: [] }));
    return jsonResp({
      code: 0,
      message: 'ok',
      data: {
        items: (res.results || []).map(row => ({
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
    });
  }

  const detailMatch = pathname.match(/^\/api\/v1\/analyses\/(\d+)$/);
  if (detailMatch) {
    const id = Number(detailMatch[1]);
    if (method === 'GET') {
      const row = await env.DB.prepare('SELECT * FROM content_analyses WHERE id = ? LIMIT 1').bind(id).first<Record<string, any>>();
      if (!row) return jsonResp({ code: 404, message: '未找到该核查记录。', data: null }, 404);
      let result = null;
      let sourceMeta = null;
      try { result = JSON.parse(row.result_json); } catch {}
      try { sourceMeta = JSON.parse(row.source_meta_json || 'null'); } catch {}
      return jsonResp({ code: 0, message: 'ok', data: { id, mode: row.mode, sourceUrl: row.source_url, sourceMeta, createdAt: row.created_at, result } });
    }
    if (method === 'DELETE') {
      if (!isSameOriginRequest(request)) {
        return jsonResp({ code: 403001, message: '仅允许本站同源请求。', data: null }, 403);
      }
      await env.DB.prepare('DELETE FROM content_analyses WHERE id = ?').bind(id).run();
      return jsonResp({ code: 0, message: 'ok', data: { id, deleted: true } });
    }
  }

  let mod = LEGACY_STATIC.get(pathname);
  let params: Record<string, string> = {};
  if (!mod) {
    const postMatch = pathname.match(/^\/api\/v1\/posts\/([^/]+)$/);
    if (postMatch) { mod = fnV1PostBySlug; params = { slug: decodeURIComponent(postMatch[1]) }; }
    const termMatch = pathname.match(/^\/api\/v1\/terms\/([^/]+)$/);
    if (termMatch) { mod = fnV1Terms; params = { resource: decodeURIComponent(termMatch[1]) }; }
  }
  if (!mod) return null;
  const key = `onRequest${method.charAt(0)}${method.slice(1).toLowerCase()}`;
  const handler = mod[key] || mod.onRequest;
  if (typeof handler !== 'function') return jsonResp({ code: 405, message: 'Method not allowed', data: null }, 405);
  return handler({ request, env, params, data: {}, waitUntil: (p: Promise<unknown>) => ctx?.waitUntil?.(p) });
}

export const peanutApp = createPeanutApp(handleLegacy);

export default {
  async fetch(request: Request, env: PeanutEnv, ctx: any): Promise<Response> {
    const url = new URL(request.url);
    if (url.pathname.startsWith('/api/')) {
      return peanutApp.fetch(request, env, ctx);
    }
    if (env.ASSETS && typeof env.ASSETS.fetch === 'function') {
      return env.ASSETS.fetch(request);
    }
    return new Response('Assets binding missing', { status: 500 });
  },

  async queue(batch: { messages: Array<{ body: AnalysisQueueMessage; ack(): void; retry(): void }> }, env: PeanutEnv) {
    for (const message of batch.messages) {
      try {
        await processAnalysisQueueMessage(message.body, env);
        message.ack();
      } catch {
        message.retry();
      }
    }
  },

  async scheduled(_event: unknown, env: PeanutEnv, ctx: any) {
    const task = runScheduledMaintenance(env);
    if (ctx?.waitUntil) ctx.waitUntil(task);
    else await task;
  },
};
