import { Hono } from 'hono';
import type { PeanutHonoEnv } from './env';
import { errPayload, makeRequestId, okPayload } from '../shared/response';
import { resolveAuthenticatedUser } from './auth/security';
import { authRoutes } from './routes/auth';
import { eventsRoutes } from './routes/events';
import { coreDomainRoutes } from './routes/contents';
import { storageRoutes } from './routes/storage';
import { analysisRoutes } from './routes/analysis';
import { usersRoutes } from './routes/users';
import { adminRoutes } from './routes/admin';
import { openapiRoutes } from './routes/openapi';

export function createPeanutApp(legacyHandler?: (req: Request, env: any, ctx: any) => Promise<Response | null>) {
  const app = new Hono<PeanutHonoEnv>();

  // 全局 Request ID、安全头、CORS 白名单（鉴权路由绝不使用 *）与 API 用量日志
  app.use('*', async (c, next) => {
    const requestId = c.req.header('X-Request-Id') || makeRequestId();
    const startedAt = Date.now();
    c.set('requestId', requestId);
    c.set('startedAt', startedAt);

    // CORS allowlist
    const origin = c.req.header('Origin') || '';
    const allowedList = String(c.env.CORS_ALLOWED_ORIGINS || '')
      .split(',')
      .map(s => s.trim())
      .filter(Boolean);
    const reqOrigin = new URL(c.req.url).origin;
    const isAllowedOrigin = origin && (origin === reqOrigin || allowedList.includes(origin));

    if (c.req.method === 'OPTIONS') {
      const headers: Record<string, string> = {
        'X-Request-Id': requestId,
        'Access-Control-Allow-Methods': 'GET,POST,PUT,PATCH,DELETE,OPTIONS',
        'Access-Control-Allow-Headers': 'Content-Type,Authorization,X-Request-Id',
        'Access-Control-Max-Age': '86400',
      };
      if (isAllowedOrigin) {
        headers['Access-Control-Allow-Origin'] = origin;
        headers['Access-Control-Allow-Credentials'] = 'true';
      }
      return new Response(null, { status: 204, headers });
    }

    // 解析登录态（Bearer / HttpOnly peanut_session / legacy canvas_admin）
    const user = await resolveAuthenticatedUser(c.req.raw, c.env);
    c.set('user', user);

    await next();

    const latencyMs = Math.max(0, Date.now() - startedAt);
    c.header('X-Request-Id', requestId);
    c.header('X-Content-Type-Options', 'nosniff');
    c.header('Referrer-Policy', 'same-origin');
    if (isAllowedOrigin) {
      c.header('Access-Control-Allow-Origin', origin);
      c.header('Access-Control-Allow-Credentials', 'true');
      c.header('Vary', 'Origin');
    }

    // 异步记录 API 使用日志（非阻塞，排除健康检查自身高频噪音）
    const path = c.req.path;
    if (path.startsWith('/api/') && path !== '/api/health') {
      const logPromise = c.env.DB.prepare(
        `INSERT INTO api_usage_logs (method, path, status_code, latency_ms, origin, request_id, user_id)
         VALUES (?, ?, ?, ?, ?, ?, ?)`
      )
        .bind(c.req.method, path.slice(0, 120), c.res.status, latencyMs, origin.slice(0, 120), requestId, user?.id ?? null)
        .run()
        .catch(() => {});
      try {
        c.executionCtx?.waitUntil?.(logPromise);
      } catch {
        // local node environment without executionCtx
      }
    }
  });

  // 全局异常脱敏
  app.onError(async (err, c) => {
    const requestId = c.get('requestId') || makeRequestId();
    const message = '服务处理请求时发生异常，请稍后重试。';
    try {
      await c.env.DB.prepare(
        `INSERT INTO system_error_logs (level, path, code, message, request_id) VALUES ('error', ?, 'UNHANDLED_ERROR', ?, ?)`
      )
        .bind(c.req.path, String(err?.message || 'Unknown error').slice(0, 300), requestId)
        .run();
    } catch {
      // ignore
    }
    return c.json(errPayload('INTERNAL_ERROR', message, requestId), 500);
  });

  // 健康检查
  app.get('/api/health', c =>
    c.json(
      okPayload(
        {
          ok: true,
          service: 'peanut-backend-hono',
          mode: 'cloudflare-workers-d1',
          bindings: {
            db: Boolean(c.env.DB),
            kv: Boolean(c.env.CACHE_KV),
            queue: Boolean(c.env.ANALYSIS_QUEUE),
            ai: Boolean(c.env.AI),
            imgbedTokenConfigured: Boolean(c.env.IMG_API_TOKEN),
          },
        },
        c.get('requestId')
      )
    )
  );

  // 公开站点配置（KV 缓存）
  app.get('/api/v1/public/settings', async c => {
    const rows = await c.env.DB.prepare(
      'SELECT setting_key AS key, setting_value AS value FROM system_settings WHERE is_public = 1'
    ).all<{ key: string; value: string }>();
    const map: Record<string, string> = {};
    for (const r of rows.results || []) map[r.key] = r.value;
    return c.json(okPayload(map, c.get('requestId')));
  });

  // 注册 Hono v1 业务路由
  app.route('/api/v1/auth', authRoutes);
  app.route('/api/v1', eventsRoutes);
  app.route('/api/v1', coreDomainRoutes);
  app.route('/api/v1/storage', storageRoutes);
  app.route('/api/v1/analysis', analysisRoutes);
  app.route('/api/v1/users', usersRoutes);
  app.route('/api/v1/admin', adminRoutes);
  app.route('/api/v1', openapiRoutes);

  // 兼容未迁移的 legacy API（/api/v1/posts, /api/v1/canvas/data, /api/v1/analyze, /api/v1/analyses 等）
  app.all('/api/*', async c => {
    if (legacyHandler) {
      const resp = await legacyHandler(c.req.raw, c.env, c.executionCtx);
      if (resp) return resp;
    }
    return c.json(errPayload('NOT_FOUND', `未找到 API 路径：${c.req.path}`, c.get('requestId')), 404);
  });

  return app;
}
