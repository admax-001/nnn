import { Hono } from 'hono';
import { z } from 'zod';
import type { PeanutHonoEnv } from '../env';
import type { DashboardStatsDTO } from '../../shared/types';
import { errPayload, okPayload } from '../../shared/response';
import { logAdminAudit, requirePermission } from '../auth/security';
import { CACHE_KEYS, kvDelete } from '../cache/kv';
import { ImgbedStorageProvider } from '../storage/imgbedProvider';
import { nowIso, sanitizeAuditSummary } from '../utils/security';

const settingUpdateSchema = z.object({
  settings: z.array(
    z.object({
      key: z.string().trim().min(1).max(80),
      value: z.string().max(2000),
    })
  ),
});

const userActionSchema = z.object({
  status: z.enum(['active', 'banned']).optional(),
  banReason: z.string().trim().max(200).optional(),
  roleCode: z.enum(['super_admin', 'admin', 'editor', 'reviewer', 'user']).optional(),
});

export const adminRoutes = new Hono<PeanutHonoEnv>();

adminRoutes.use('*', requirePermission('admin:access'));

adminRoutes.get('/dashboard', async c => {
  const rangeDays = Math.min(90, Math.max(1, Number(c.req.query('days') || 7)));
  const db = c.env.DB;
  const safeNum = async (sql: string, ...args: unknown[]) => {
    try {
      const r = await db.prepare(sql).bind(...args).first<{ val: number }>();
      return Number(r?.val || 0);
    } catch {
      return 0;
    }
  };
  const todayPrefix = new Date().toISOString().slice(0, 10);

  const [
    totalEvents,
    todayEvents,
    pendingEvents,
    trackingEvents,
    verifiedEvents,
    pendingJobs,
    publishedReports,
    failedJobs,
    totalUsers,
    todayUsers,
    bannedUsers,
    totalBytes,
    todayUploads,
    totalFiles,
    totalCalls,
    errorCount,
    avgLatencyMs,
  ] = await Promise.all([
    safeNum('SELECT COUNT(*) AS val FROM events WHERE deleted_at IS NULL'),
    safeNum('SELECT COUNT(*) AS val FROM events WHERE deleted_at IS NULL AND substr(created_at, 1, 10) = ?', todayPrefix),
    safeNum("SELECT COUNT(*) AS val FROM events WHERE deleted_at IS NULL AND lifecycle_status = 'pending_review'"),
    safeNum("SELECT COUNT(*) AS val FROM events WHERE deleted_at IS NULL AND lifecycle_status = 'tracking'"),
    safeNum("SELECT COUNT(*) AS val FROM events WHERE deleted_at IS NULL AND lifecycle_status = 'verified'"),
    safeNum("SELECT COUNT(*) AS val FROM analysis_jobs WHERE status IN ('queued', 'running', 'needs_config')"),
    safeNum("SELECT COUNT(*) AS val FROM analysis_reports WHERE deleted_at IS NULL AND publish_status = 'published'"),
    safeNum("SELECT COUNT(*) AS val FROM analysis_jobs WHERE status = 'failed'"),
    safeNum('SELECT COUNT(*) AS val FROM users WHERE deleted_at IS NULL'),
    safeNum('SELECT COUNT(*) AS val FROM users WHERE deleted_at IS NULL AND substr(created_at, 1, 10) = ?', todayPrefix),
    safeNum("SELECT COUNT(*) AS val FROM users WHERE status = 'banned' AND deleted_at IS NULL"),
    safeNum("SELECT COALESCE(SUM(size_bytes), 0) AS val FROM storage_objects WHERE status = 'active'"),
    safeNum("SELECT COUNT(*) AS val FROM storage_objects WHERE status = 'active' AND substr(created_at, 1, 10) = ?", todayPrefix),
    safeNum("SELECT COUNT(*) AS val FROM storage_objects WHERE status = 'active'"),
    safeNum("SELECT COUNT(*) AS val FROM api_usage_logs WHERE datetime(created_at) >= datetime('now', ?)", `-${rangeDays} days`),
    safeNum("SELECT COUNT(*) AS val FROM api_usage_logs WHERE status_code >= 400 AND datetime(created_at) >= datetime('now', ?)", `-${rangeDays} days`),
    safeNum("SELECT COALESCE(ROUND(AVG(latency_ms)), 0) AS val FROM api_usage_logs WHERE datetime(created_at) >= datetime('now', ?)", `-${rangeDays} days`),
  ]);

  const errorsRes = await db
    .prepare('SELECT id, level, path, code, message, request_id AS requestId, created_at AS createdAt FROM system_error_logs ORDER BY id DESC LIMIT 10')
    .all()
    .catch(() => ({ results: [] }));

  const trends: DashboardStatsDTO['trends'] = [];
  for (let i = rangeDays - 1; i >= 0; i--) {
    const d = new Date(Date.now() - i * 86400_000).toISOString().slice(0, 10);
    const [eCnt, aCnt, uCnt] = await Promise.all([
      safeNum('SELECT COUNT(*) AS val FROM events WHERE substr(created_at, 1, 10) = ?', d),
      safeNum('SELECT COUNT(*) AS val FROM api_usage_logs WHERE substr(created_at, 1, 10) = ?', d),
      safeNum('SELECT COUNT(*) AS val FROM storage_objects WHERE substr(created_at, 1, 10) = ?', d),
    ]);
    trends.push({ date: d.slice(5), events: eCnt, apiCalls: aCnt, uploads: uCnt });
  }

  const dto: DashboardStatsDTO = {
    rangeDays,
    events: {
      total: totalEvents,
      todayNew: todayEvents,
      pendingReview: pendingEvents,
      tracking: trackingEvents,
      verified: verifiedEvents,
    },
    analysis: {
      pendingJobs,
      publishedReports,
      failedJobs,
    },
    users: {
      total: totalUsers,
      todayNew: todayUsers,
      banned: bannedUsers,
    },
    storage: {
      totalBytes,
      todayUploads,
      totalFiles,
    },
    api: {
      totalCalls,
      errorCount,
      avgLatencyMs,
    },
    recentErrors: (errorsRes.results || []) as DashboardStatsDTO['recentErrors'],
    trends,
  };

  return c.json(okPayload(dto, c.get('requestId')));
});

adminRoutes.get('/events', async c => {
  const rows = await c.env.DB.prepare(
    `SELECT e.*, c.name AS category_name
     FROM events e LEFT JOIN event_categories c ON c.id = e.category_id
     ORDER BY e.is_pinned DESC, e.updated_at DESC LIMIT 100`
  ).all();
  return c.json(okPayload({ items: rows.results || [] }, c.get('requestId')));
});

adminRoutes.get('/reports', async c => {
  const rows = await c.env.DB.prepare(
    `SELECT r.*, e.title AS event_title
     FROM analysis_reports r LEFT JOIN events e ON e.id = r.event_id
     WHERE r.deleted_at IS NULL ORDER BY r.updated_at DESC LIMIT 100`
  ).all();
  return c.json(okPayload({ items: rows.results || [] }, c.get('requestId')));
});

adminRoutes.get('/users', requirePermission('users:manage'), async c => {
  const rows = await c.env.DB.prepare(
    `SELECT u.id, u.username, u.email, u.display_name, u.status, u.ban_reason, u.last_login_at, u.created_at,
       GROUP_CONCAT(r.code) AS role_codes
     FROM users u
     LEFT JOIN user_roles ur ON ur.user_id = u.id
     LEFT JOIN roles r ON r.id = ur.role_id
     WHERE u.deleted_at IS NULL
     GROUP BY u.id
     ORDER BY u.id DESC LIMIT 100`
  ).all();
  const items = (rows.results || []).map((r: any) => ({
    ...r,
    roles: r.role_codes ? String(r.role_codes).split(',') : [],
  }));
  return c.json(okPayload({ items }, c.get('requestId')));
});

adminRoutes.patch('/users/:id', requirePermission('users:manage'), async c => {
  const id = Number(c.req.param('id'));
  const parsed = userActionSchema.safeParse(await c.req.json().catch(() => null));
  if (!parsed.success) return c.json(errPayload('VALIDATION_ERROR', '用户管理参数无效。', c.get('requestId')), 400);
  const d = parsed.data;
  if (d.status) {
    await c.env.DB.prepare('UPDATE users SET status = ?, ban_reason = ?, updated_at = ? WHERE id = ?')
      .bind(d.status, d.status === 'banned' ? (d.banReason || '管理员封禁') : '', nowIso(), id)
      .run();
  }
  if (d.roleCode) {
    const role = await c.env.DB.prepare('SELECT id FROM roles WHERE code = ? LIMIT 1').bind(d.roleCode).first<{ id: number }>();
    if (role) {
      await c.env.DB.prepare('DELETE FROM user_roles WHERE user_id = ?').bind(id).run();
      await c.env.DB.prepare('INSERT OR IGNORE INTO user_roles (user_id, role_id, assigned_by) VALUES (?, ?, ?)')
        .bind(id, role.id, c.get('user')?.id ?? null)
        .run();
    }
  }
  await logAdminAudit(c.env, {
    actor: c.get('user'),
    action: 'admin.users.update',
    targetType: 'user',
    targetId: id,
    afterSummary: sanitizeAuditSummary(d),
    requestId: c.get('requestId'),
    resultStatus: 'success',
  });
  return c.json(okPayload({ id, updated: true }, c.get('requestId')));
});

adminRoutes.get('/storage', requirePermission('storage:manage'), async c => {
  const provider = new ImgbedStorageProvider(c.env);
  const [files, logs, providers] = await Promise.all([
    c.env.DB.prepare("SELECT * FROM storage_objects WHERE status = 'active' ORDER BY created_at DESC LIMIT 60").all(),
    c.env.DB.prepare('SELECT * FROM storage_operation_logs ORDER BY id DESC LIMIT 40').all(),
    c.env.DB.prepare('SELECT * FROM storage_providers ORDER BY is_default DESC').all(),
  ]);
  return c.json(
    okPayload(
      {
        tokenConfigured: provider.isTokenConfigured(), // 绝不返回明文 Token
        apiUrl: provider.getApiUrl(),
        baseUrl: provider.getBaseUrl(),
        providers: providers.results || [],
        files: files.results || [],
        logs: logs.results || [],
        pendingEndpoints: provider.getPendingEndpoints(),
      },
      c.get('requestId')
    )
  );
});

adminRoutes.get('/logs', requirePermission('logs:read'), async c => {
  const [audits, apiLogs, errors] = await Promise.all([
    c.env.DB.prepare('SELECT * FROM admin_audit_logs ORDER BY id DESC LIMIT 100').all(),
    c.env.DB.prepare('SELECT * FROM api_usage_logs ORDER BY id DESC LIMIT 100').all(),
    c.env.DB.prepare('SELECT * FROM system_error_logs ORDER BY id DESC LIMIT 50').all(),
  ]);
  return c.json(
    okPayload(
      {
        auditLogs: audits.results || [],
        apiUsageLogs: apiLogs.results || [],
        errorLogs: errors.results || [],
      },
      c.get('requestId')
    )
  );
});

adminRoutes.get('/api-stats', requirePermission('logs:read'), async c => {
  const byPath = await c.env.DB.prepare(
    `SELECT path, method, COUNT(*) AS calls,
       SUM(CASE WHEN status_code >= 400 THEN 1 ELSE 0 END) AS errors,
       ROUND(AVG(latency_ms)) AS avgLatencyMs
     FROM api_usage_logs
     GROUP BY path, method
     ORDER BY calls DESC LIMIT 40`
  ).all();
  const provider = new ImgbedStorageProvider(c.env);
  return c.json(
    okPayload(
      {
        apiVersion: 'v1',
        endpoints: byPath.results || [],
        health: {
          database: 'connected',
          kvCache: c.env.CACHE_KV ? 'bound' : 'memory_fallback',
          queue: c.env.ANALYSIS_QUEUE ? 'bound' : 'pending_binding',
          ai: c.env.AI || c.env.GEMINI_API_KEY ? 'configured' : 'unconfigured',
          storageTokenConfigured: provider.isTokenConfigured(),
        },
      },
      c.get('requestId')
    )
  );
});

adminRoutes.get('/settings', requirePermission('settings:manage'), async c => {
  const rows = await c.env.DB.prepare('SELECT * FROM system_settings ORDER BY setting_group ASC, setting_key ASC').all();
  return c.json(okPayload({ items: rows.results || [] }, c.get('requestId')));
});

adminRoutes.put('/settings', requirePermission('settings:manage'), async c => {
  const parsed = settingUpdateSchema.safeParse(await c.req.json().catch(() => null));
  if (!parsed.success) return c.json(errPayload('VALIDATION_ERROR', '设置参数无效。', c.get('requestId')), 400);
  const now = nowIso();
  const user = c.get('user');
  for (const item of parsed.data.settings) {
    // 禁止把任何敏感凭证写入 system_settings
    if (/(token|secret|password|api_key)/i.test(item.key)) continue;
    await c.env.DB.prepare(
      `UPDATE system_settings SET setting_value = ?, updated_by = ?, updated_at = ? WHERE setting_key = ?`
    ).bind(item.value, user?.id ?? null, now, item.key).run();
  }
  await kvDelete(c.env.CACHE_KV, CACHE_KEYS.publicSettings);
  await logAdminAudit(c.env, {
    actor: user,
    action: 'admin.settings.update',
    targetType: 'system_settings',
    afterSummary: parsed.data.settings.map(s => s.key).join(', '),
    requestId: c.get('requestId'),
    resultStatus: 'success',
  });
  const rows = await c.env.DB.prepare('SELECT * FROM system_settings ORDER BY setting_group ASC, setting_key ASC').all();
  return c.json(okPayload({ items: rows.results || [] }, c.get('requestId')));
});

// 兼容旧后台状态接口 /api/v1/admin/system-status
adminRoutes.get('/system-status', async c => {
  const safeCount = async (sql: string) => {
    try { return Number((await c.env.DB.prepare(sql).first<{ count: number }>())?.count || 0); } catch { return 0; }
  };
  return c.json({
    code: 0,
    message: 'ok',
    data: {
      hasGeminiKey: Boolean(c.env.GEMINI_API_KEY || c.env.GOOGLE_API_KEY),
      hasImgbedToken: Boolean(c.env.IMG_API_TOKEN),
      hasGithubSync: Boolean(c.env.GITHUB_TOKEN && c.env.GITHUB_OWNER && c.env.GITHUB_REPO),
      hasDeployHook: Boolean(c.env.CLOUDFLARE_PAGES_DEPLOY_HOOK),
      nodeVersion: 'cloudflare-workers-hono',
      counts: {
        events: await safeCount('SELECT COUNT(*) AS count FROM events WHERE deleted_at IS NULL'),
        analyses: await safeCount('SELECT COUNT(*) AS count FROM content_analyses'),
        postsPublished: await safeCount("SELECT COUNT(*) AS count FROM posts WHERE type = 'post' AND deleted_at IS NULL AND draft = 0"),
        storageFiles: await safeCount("SELECT COUNT(*) AS count FROM storage_objects WHERE status = 'active'"),
      },
    },
  });
});
