import { Hono } from 'hono';
import { z } from 'zod';
import type { PeanutHonoEnv } from '../env';
import { errPayload, okPayload } from '../../shared/response';
import {
  buildClearCookieHeader,
  buildLegacyClearCookieHeader,
  createUserSession,
  hashPasswordPbkdf2,
  loadUserWithRbac,
  logAdminAudit,
  revokeSession,
  syncLegacyAdminToUser,
  verifyPasswordPbkdf2,
  verifyTurnstile,
} from '../auth/security';
import { isSameOriginRequest, nowIso, sha256Hex } from '../utils/security';

const registerSchema = z.object({
  username: z.string().trim().min(3).max(32).regex(/^[a-zA-Z0-9_-]+$/),
  email: z.string().trim().email().optional().or(z.literal('')),
  password: z.string().min(8).max(128),
  displayName: z.string().trim().max(40).optional(),
  turnstileToken: z.string().optional(),
});

const loginSchema = z.object({
  username: z.string().trim().min(1).max(64),
  password: z.string().min(1).max(128),
  turnstileToken: z.string().optional(),
});

const bootstrapSchema = z.object({
  username: z.string().trim().min(3).max(32).regex(/^[a-zA-Z0-9_-]+$/),
  password: z.string().min(8).max(128),
  displayName: z.string().trim().max(40).optional(),
});

export const authRoutes = new Hono<PeanutHonoEnv>();

function isMissingTableError(err: unknown): boolean {
  const msg = String((err as any)?.message || err || '').toLowerCase();
  return msg.includes('no such table') || msg.includes('no such column');
}

authRoutes.get('/status', async c => {
  try {
    const adminRow = await c.env.DB.prepare(
      `SELECT COUNT(*) AS count FROM users u
       INNER JOIN user_roles ur ON ur.user_id = u.id
       INNER JOIN roles r ON r.id = ur.role_id
       WHERE r.code = 'super_admin' AND u.deleted_at IS NULL`
    ).first<{ count: number }>();

    const legacyRow = await c.env.DB.prepare(
      'SELECT COUNT(*) AS count FROM admin_users WHERE is_admin = 1'
    ).first<{ count: number }>().catch(() => ({ count: 0 }));

    const hasAdmin = Number(adminRow?.count || 0) > 0 || Number(legacyRow?.count || 0) > 0;
    const user = c.get('user');

    return c.json(
      okPayload(
        {
          hasAdmin,
          needsSetup: !hasAdmin,
          authenticated: Boolean(user),
          user,
          turnstileEnabled: Boolean(c.env.TURNSTILE_SECRET_KEY),
        },
        c.get('requestId')
      )
    );
  } catch (err) {
    if (isMissingTableError(err)) {
      return c.json(
        errPayload(
          'SCHEMA_MIGRATION_REQUIRED',
          'D1 数据库尚未完成迁移，请先执行 migrations/0006_peanut_full_backend.sql 后再初始化管理员。',
          c.get('requestId')
        ),
        503
      );
    }
    throw err;
  }
});

authRoutes.get('/me', c => {
  const user = c.get('user');
  if (!user) return c.json(errPayload('UNAUTHORIZED', '尚未登录。', c.get('requestId')), 401);
  return c.json(okPayload(user, c.get('requestId')));
});

authRoutes.post('/bootstrap', async c => {
  if (!isSameOriginRequest(c.req.raw)) {
    return c.json(errPayload('CSRF_REJECTED', '仅允许同源请求。', c.get('requestId')), 403);
  }
  try {
    const existing = await c.env.DB.prepare(
      `SELECT COUNT(*) AS count FROM users u
       INNER JOIN user_roles ur ON ur.user_id = u.id
       INNER JOIN roles r ON r.id = ur.role_id
       WHERE r.code = 'super_admin' AND u.deleted_at IS NULL`
    ).first<{ count: number }>();
    const legacyCount = await c.env.DB.prepare(
      'SELECT COUNT(*) AS count FROM admin_users WHERE is_admin = 1'
    ).first<{ count: number }>().catch(() => ({ count: 0 }));

    if (Number(existing?.count || 0) > 0 || Number(legacyCount?.count || 0) > 0) {
      return c.json(errPayload('ALREADY_BOOTSTRAPPED', '系统已存在管理员账号，禁止重复初始化。', c.get('requestId')), 409);
    }
  } catch (err) {
    if (isMissingTableError(err)) {
      return c.json(
        errPayload(
          'SCHEMA_MIGRATION_REQUIRED',
          'D1 数据库尚未完成迁移，请先执行 migrations/0006_peanut_full_backend.sql 后再初始化管理员。',
          c.get('requestId')
        ),
        503
      );
    }
    throw err;
  }

  const parsed = bootstrapSchema.safeParse(await c.req.json().catch(() => null));
  if (!parsed.success) {
    return c.json(errPayload('VALIDATION_ERROR', '请输入 3-32 位字母/数字用户名与至少 8 位密码。', c.get('requestId')), 400);
  }

  const hash = await hashPasswordPbkdf2(parsed.data.password);
  // 同时写入 legacy admin_users 表以维持单管理员唯一约束兼容性
  const legacyIns = await c.env.DB.prepare(
    `INSERT INTO admin_users (username, password_hash, is_admin) VALUES (?, ?, 1)`
  )
    .bind(parsed.data.username, hash)
    .run();
  const legacyId = Number(legacyIns.meta?.last_row_id || 0) || null;

  const ins = await c.env.DB.prepare(
    `INSERT INTO users (username, password_hash, display_name, status, legacy_admin_id)
     VALUES (?, ?, ?, 'active', ?)`
  )
    .bind(parsed.data.username, hash, parsed.data.displayName || parsed.data.username, legacyId)
    .run();
  const userId = Number(ins.meta?.last_row_id || 0);

  const superRole = await c.env.DB.prepare("SELECT id FROM roles WHERE code = 'super_admin' LIMIT 1").first<{
    id: number;
  }>();
  if (superRole && userId) {
    await c.env.DB.prepare('INSERT OR IGNORE INTO user_roles (user_id, role_id) VALUES (?, ?)')
      .bind(userId, superRole.id)
      .run();
  }

  const user = await loadUserWithRbac(c.env, userId);
  const sess = await createUserSession(c.env, c.req.raw, userId);
  await logAdminAudit(c.env, {
    actor: user,
    action: 'auth.bootstrap_admin',
    targetType: 'user',
    targetId: userId,
    afterSummary: `初始化超级管理员: ${parsed.data.username}`,
    requestId: c.get('requestId'),
    resultStatus: 'success',
  });

  return c.json(
    okPayload({ user, token: sess.sessionToken, expiresAt: sess.expiresAt }, c.get('requestId')),
    201,
    { 'Set-Cookie': sess.cookieHeader }
  );
});

authRoutes.post('/register', async c => {
  if (!isSameOriginRequest(c.req.raw)) {
    return c.json(errPayload('CSRF_REJECTED', '仅允许同源请求。', c.get('requestId')), 403);
  }
  try {
    const setting = await c.env.DB.prepare(
      "SELECT setting_value FROM system_settings WHERE setting_key = 'auth.allow_registration' LIMIT 1"
    ).first<{ setting_value: string }>();
    if (setting?.setting_value === 'false') {
      return c.json(errPayload('REGISTRATION_DISABLED', '当前暂未开放自助注册。', c.get('requestId')), 403);
    }

    const parsed = registerSchema.safeParse(await c.req.json().catch(() => null));
    if (!parsed.success) {
      return c.json(errPayload('VALIDATION_ERROR', '注册参数无效，密码至少需要 8 位。', c.get('requestId')), 400);
    }
    const humanOk = await verifyTurnstile(parsed.data.turnstileToken, c.env);
    if (!humanOk) {
      return c.json(errPayload('TURNSTILE_FAILED', '人机验证未通过，请重试。', c.get('requestId')), 403);
    }

    const dup = await c.env.DB.prepare('SELECT id FROM users WHERE username = ? LIMIT 1')
      .bind(parsed.data.username)
      .first();
    if (dup) {
      return c.json(errPayload('USERNAME_EXISTS', '该用户名已被占用。', c.get('requestId')), 409);
    }

    const hash = await hashPasswordPbkdf2(parsed.data.password);
    const emailVal = parsed.data.email?.trim() || null;
    const ins = await c.env.DB.prepare(
      `INSERT INTO users (username, email, password_hash, display_name, status)
       VALUES (?, ?, ?, ?, 'active')`
    )
      .bind(parsed.data.username, emailVal, hash, parsed.data.displayName || parsed.data.username)
      .run();
    const userId = Number(ins.meta?.last_row_id || 0);

    const userRole = await c.env.DB.prepare("SELECT id FROM roles WHERE code = 'user' LIMIT 1").first<{ id: number }>();
    if (userRole) {
      await c.env.DB.prepare('INSERT OR IGNORE INTO user_roles (user_id, role_id) VALUES (?, ?)')
        .bind(userId, userRole.id)
        .run();
    }

    const user = await loadUserWithRbac(c.env, userId);
    const sess = await createUserSession(c.env, c.req.raw, userId);
    return c.json(
      okPayload({ user, token: sess.sessionToken, expiresAt: sess.expiresAt }, c.get('requestId')),
      201,
      { 'Set-Cookie': sess.cookieHeader }
    );
  } catch (err) {
    if (isMissingTableError(err)) {
      return c.json(
        errPayload(
          'SCHEMA_MIGRATION_REQUIRED',
          'D1 数据库尚未完成迁移，请先执行 migrations/0006_peanut_full_backend.sql 后再注册账号。',
          c.get('requestId')
        ),
        503
      );
    }
    throw err;
  }
});

authRoutes.post('/login', async c => {
  if (!isSameOriginRequest(c.req.raw)) {
    return c.json(errPayload('CSRF_REJECTED', '仅允许同源请求。', c.get('requestId')), 403);
  }
  const parsed = loginSchema.safeParse(await c.req.json().catch(() => null));
  if (!parsed.success) {
    return c.json(errPayload('VALIDATION_ERROR', '请输入用户名和密码。', c.get('requestId')), 400);
  }
  const humanOk = await verifyTurnstile(parsed.data.turnstileToken, c.env);
  if (!humanOk) {
    return c.json(errPayload('TURNSTILE_FAILED', '人机验证未通过。', c.get('requestId')), 403);
  }

  let userRow: { id: number; username: string; password_hash: string; status: string } | null = null;
  try {
    userRow = await c.env.DB.prepare(
      `SELECT id, username, password_hash, status FROM users
       WHERE (username = ? OR email = ?) AND deleted_at IS NULL LIMIT 1`
    )
      .bind(parsed.data.username, parsed.data.username)
      .first<{ id: number; username: string; password_hash: string; status: string }>();
  } catch (err) {
    if (isMissingTableError(err)) {
      return c.json(
        errPayload(
          'SCHEMA_MIGRATION_REQUIRED',
          'D1 数据库尚未完成迁移，请先执行 migrations/0006_peanut_full_backend.sql。另外后台不再使用 ADMIN_PASSWORD 环境变量登录，请迁移后首次访问后台创建唯一超级管理员。',
          c.get('requestId')
        ),
        503
      );
    }
    throw err;
  }

  let userId: number | null = null;
  if (userRow) {
    if (userRow.status === 'banned') {
      return c.json(errPayload('ACCOUNT_BANNED', '该账号已被封禁，请联系管理员。', c.get('requestId')), 403);
    }
    const ok = await verifyPasswordPbkdf2(parsed.data.password, userRow.password_hash);
    if (!ok) {
      return c.json(errPayload('INVALID_CREDENTIALS', '用户名或密码错误。', c.get('requestId')), 401);
    }
    userId = Number(userRow.id);
  } else {
    // 兼容 legacy admin_users 表首次登录同步
    const legacy = await c.env.DB.prepare(
      'SELECT id, username, password_hash FROM admin_users WHERE username = ? LIMIT 1'
    )
      .bind(parsed.data.username)
      .first<{ id: number; username: string; password_hash: string }>()
      .catch(() => null);
    if (!legacy) {
      return c.json(errPayload('INVALID_CREDENTIALS', '用户名或密码错误。', c.get('requestId')), 401);
    }
    const ok = await verifyPasswordPbkdf2(parsed.data.password, legacy.password_hash);
    if (!ok) {
      return c.json(errPayload('INVALID_CREDENTIALS', '用户名或密码错误。', c.get('requestId')), 401);
    }
    const synced = await syncLegacyAdminToUser(c.env, legacy);
    userId = synced?.id || null;
  }

  if (!userId) {
    return c.json(errPayload('AUTH_ERROR', '登录状态初始化失败。', c.get('requestId')), 500);
  }

  await c.env.DB.prepare('UPDATE users SET last_login_at = ? WHERE id = ?').bind(nowIso(), userId).run();
  const user = await loadUserWithRbac(c.env, userId);
  const sess = await createUserSession(c.env, c.req.raw, userId);

  if (user?.roles.includes('super_admin') || user?.roles.includes('admin')) {
    await logAdminAudit(c.env, {
      actor: user,
      action: 'auth.login',
      targetType: 'user',
      targetId: userId,
      requestId: c.get('requestId'),
      resultStatus: 'success',
    });
  }

  return c.json(
    okPayload({ user, token: sess.sessionToken, expiresAt: sess.expiresAt }, c.get('requestId')),
    200,
    { 'Set-Cookie': sess.cookieHeader }
  );
});

authRoutes.post('/logout', async c => {
  if (!isSameOriginRequest(c.req.raw)) {
    return c.json(errPayload('CSRF_REJECTED', '仅允许同源请求。', c.get('requestId')), 403);
  }
  await revokeSession(c.req.raw, c.env);
  const headers = new Headers({
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
  });
  headers.append('Set-Cookie', buildClearCookieHeader(c.req.raw));
  headers.append('Set-Cookie', buildLegacyClearCookieHeader(c.req.raw));
  return new Response(JSON.stringify(okPayload({ loggedOut: true }, c.get('requestId'))), {
    status: 200,
    headers,
  });
});

authRoutes.post('/refresh', async c => {
  const body = (await c.req.json().catch(() => null)) as { refreshToken?: string } | null;
  if (!body?.refreshToken) {
    return c.json(errPayload('VALIDATION_ERROR', '缺少 refreshToken。', c.get('requestId')), 400);
  }
  const hash = await sha256Hex(body.refreshToken);
  const sess = await c.env.DB.prepare(
    'SELECT id, user_id, revoked_at FROM user_sessions WHERE refresh_hash = ? LIMIT 1'
  )
    .bind(hash)
    .first<{ id: string; user_id: number; revoked_at: string | null }>();
  if (!sess || sess.revoked_at) {
    return c.json(errPayload('INVALID_REFRESH_TOKEN', '刷新凭证已失效，请重新登录。', c.get('requestId')), 401);
  }
  await c.env.DB.prepare('UPDATE user_sessions SET revoked_at = ? WHERE id = ?').bind(nowIso(), sess.id).run();
  const next = await createUserSession(c.env, c.req.raw, Number(sess.user_id));
  const user = await loadUserWithRbac(c.env, Number(sess.user_id));
  return c.json(
    okPayload({ user, token: next.sessionToken, refreshToken: next.refreshToken, expiresAt: next.expiresAt }, c.get('requestId')),
    200,
    { 'Set-Cookie': next.cookieHeader }
  );
});
