import type { MiddlewareHandler } from 'hono';
import type { AuthUserDTO, RoleCode } from '../../shared/types';
import { errPayload } from '../../shared/response';
import type { PeanutEnv, PeanutHonoEnv } from '../env';
import { sha256Hex } from '../utils/security';

const encoder = new TextEncoder();
const SESSION_COOKIE_NAME = 'peanut_session';
const LEGACY_ADMIN_COOKIE_NAME = 'canvas_admin';
const SESSION_TTL_SEC = 8 * 60 * 60;
const REFRESH_TTL_SEC = 7 * 24 * 60 * 60;

function base64url(bytes: Uint8Array): string {
  let binary = '';
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary).replace(/=/g, '').replace(/\+/g, '-').replace(/\//g, '_');
}

function fromBase64url(value: string): Uint8Array {
  const padded = value.replace(/-/g, '+').replace(/_/g, '/') + '='.repeat((4 - (value.length % 4)) % 4);
  const binary = atob(padded);
  return Uint8Array.from(binary, c => c.charCodeAt(0));
}

function equalBytes(a: Uint8Array, b: Uint8Array): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a[i] ^ b[i];
  return diff === 0;
}

async function hmacSign(secret: string, value: string): Promise<Uint8Array> {
  const key = await crypto.subtle.importKey('raw', encoder.encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  return new Uint8Array(await crypto.subtle.sign('HMAC', key, encoder.encode(value)));
}

export async function hashPasswordPbkdf2(password: string): Promise<string> {
  // Cloudflare Workers WebCrypto caps PBKDF2 iterations at 100000
  const iterations = 100000;
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const key = await crypto.subtle.importKey('raw', encoder.encode(password), 'PBKDF2', false, ['deriveBits']);
  const bits = await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt, iterations }, key, 256);
  return `pbkdf2-sha256$${iterations}$${base64url(salt)}$${base64url(new Uint8Array(bits))}`;
}

export async function verifyPasswordPbkdf2(password: string, encoded: string): Promise<boolean> {
  if (typeof password !== 'string' || typeof encoded !== 'string') return false;
  const [alg, iterStr, saltStr, hashStr] = encoded.split('$');
  const iterations = Number(iterStr);
  if (alg !== 'pbkdf2-sha256' || !Number.isInteger(iterations) || iterations < 50000 || iterations > 1000000) {
    return false;
  }
  try {
    const salt = fromBase64url(saltStr);
    const expected = fromBase64url(hashStr);
    const key = await crypto.subtle.importKey('raw', encoder.encode(password), 'PBKDF2', false, ['deriveBits']);
    const actual = new Uint8Array(
      await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt, iterations }, key, expected.length * 8)
    );
    return equalBytes(actual, expected);
  } catch {
    return false;
  }
}

function getCookieValue(request: Request, name: string): string {
  const raw = request.headers.get('Cookie') || '';
  for (const part of raw.split(';')) {
    const trimmed = part.trim();
    if (trimmed.startsWith(`${name}=`)) return trimmed.slice(name.length + 1);
  }
  return '';
}

function isHttpsRequest(request: Request): boolean {
  const proto = String(request.headers.get('X-Forwarded-Proto') || '').split(',')[0].trim();
  if (proto === 'https') return true;
  try {
    return new URL(request.url).protocol === 'https:';
  } catch {
    return false;
  }
}

export function buildSessionCookieHeader(request: Request, token: string, maxAge = SESSION_TTL_SEC): string {
  const https = isHttpsRequest(request);
  const attrs = https ? 'SameSite=None; Secure; Partitioned' : 'SameSite=Lax';
  return `${SESSION_COOKIE_NAME}=${token}; Path=/api/v1; Max-Age=${maxAge}; HttpOnly; ${attrs}`;
}

export function buildClearCookieHeader(request: Request): string {
  const https = isHttpsRequest(request);
  const attrs = https ? 'SameSite=None; Secure; Partitioned' : 'SameSite=Lax';
  return `${SESSION_COOKIE_NAME}=; Path=/api/v1; Max-Age=0; HttpOnly; ${attrs}`;
}

export function buildLegacyClearCookieHeader(request: Request): string {
  const https = isHttpsRequest(request);
  const attrs = https ? 'SameSite=None; Secure; Partitioned' : 'SameSite=Lax';
  return `${LEGACY_ADMIN_COOKIE_NAME}=; Path=/api/v1; Max-Age=0; HttpOnly; ${attrs}`;
}

export async function loadUserWithRbac(env: PeanutEnv, userId: number): Promise<AuthUserDTO | null> {
  const userRow = await env.DB.prepare(
    `SELECT id, username, email, display_name, avatar_url, bio, status, created_at
     FROM users WHERE id = ? AND deleted_at IS NULL LIMIT 1`
  )
    .bind(userId)
    .first<Record<string, any>>();
  if (!userRow || userRow.status === 'deleted') return null;

  const roleRows = await env.DB.prepare(
    `SELECT r.code FROM roles r
     INNER JOIN user_roles ur ON ur.role_id = r.id
     WHERE ur.user_id = ?`
  )
    .bind(userId)
    .all<{ code: string }>();
  const roles = (roleRows.results || []).map(r => r.code as RoleCode);

  const permRows = await env.DB.prepare(
    `SELECT DISTINCT p.code FROM permissions p
     INNER JOIN role_permissions rp ON rp.permission_id = p.id
     INNER JOIN user_roles ur ON ur.role_id = rp.role_id
     WHERE ur.user_id = ?`
  )
    .bind(userId)
    .all<{ code: string }>();
  const permissions = (permRows.results || []).map(p => p.code);

  return {
    id: Number(userRow.id),
    username: String(userRow.username),
    email: userRow.email ? String(userRow.email) : null,
    displayName: String(userRow.display_name || userRow.username),
    avatarUrl: String(userRow.avatar_url || ''),
    bio: String(userRow.bio || ''),
    status: userRow.status,
    roles,
    permissions,
    createdAt: String(userRow.created_at),
  };
}

/**
 * 同步兼容旧表 admin_users：如果管理员曾通过旧 /api/v1/auth/login 登录（canvas_admin cookie），
 * 自动映射到 users 表并赋予 super_admin 角色，保证单管理员升级零中断。
 */
export async function syncLegacyAdminToUser(
  env: PeanutEnv,
  legacyAdmin: { id: number; username: string; password_hash?: string }
): Promise<AuthUserDTO | null> {
  let existing = await env.DB.prepare(
    'SELECT id FROM users WHERE legacy_admin_id = ? OR username = ? LIMIT 1'
  )
    .bind(legacyAdmin.id, legacyAdmin.username)
    .first<{ id: number }>();

  if (!existing) {
    const hash = legacyAdmin.password_hash || (await hashPasswordPbkdf2(crypto.randomUUID()));
    const ins = await env.DB.prepare(
      `INSERT INTO users (username, password_hash, display_name, status, legacy_admin_id)
       VALUES (?, ?, ?, 'active', ?)`
    )
      .bind(legacyAdmin.username, hash, legacyAdmin.username, legacyAdmin.id)
      .run();
    const userId = Number(ins.meta?.last_row_id || 0);
    if (!userId) return null;
    existing = { id: userId };
  }

  const superRole = await env.DB.prepare("SELECT id FROM roles WHERE code = 'super_admin' LIMIT 1").first<{
    id: number;
  }>();
  if (superRole) {
    await env.DB.prepare('INSERT OR IGNORE INTO user_roles (user_id, role_id) VALUES (?, ?)')
      .bind(existing.id, superRole.id)
      .run();
  }
  return loadUserWithRbac(env, existing.id);
}

export async function createUserSession(
  env: PeanutEnv,
  request: Request,
  userId: number
): Promise<{ sessionToken: string; refreshToken: string; cookieHeader: string; expiresAt: string }> {
  const sessionToken = base64url(crypto.getRandomValues(new Uint8Array(32)));
  const refreshToken = base64url(crypto.getRandomValues(new Uint8Array(32)));
  const tokenHash = await sha256Hex(sessionToken);
  const refreshHash = await sha256Hex(refreshToken);
  const sessionId = crypto.randomUUID();
  const expiresAt = new Date(Date.now() + SESSION_TTL_SEC * 1000).toISOString();
  const ip = request.headers.get('CF-Connecting-IP') || request.headers.get('X-Forwarded-For')?.split(',')[0] || 'local';
  const ipHash = await sha256Hex(`${env.ADMIN_SESSION_SECRET || 'peanut'}:${ip}`);
  const ua = (request.headers.get('User-Agent') || '').slice(0, 180);

  await env.DB.prepare(
    `INSERT INTO user_sessions (id, user_id, token_hash, refresh_hash, ip_hash, user_agent, expires_at)
     VALUES (?, ?, ?, ?, ?, ?, ?)`
  )
    .bind(sessionId, userId, tokenHash, refreshHash, ipHash, ua, expiresAt)
    .run();

  return {
    sessionToken,
    refreshToken,
    cookieHeader: buildSessionCookieHeader(request, sessionToken, SESSION_TTL_SEC),
    expiresAt,
  };
}

export async function resolveAuthenticatedUser(request: Request, env: PeanutEnv): Promise<AuthUserDTO | null> {
  try {
    // 1. Check Authorization: Bearer or peanut_session cookie
    const authHeader = request.headers.get('Authorization') || '';
    const bearerToken = authHeader.toLowerCase().startsWith('bearer ') ? authHeader.slice(7).trim() : '';
    const cookieToken = getCookieValue(request, SESSION_COOKIE_NAME);
    const token = bearerToken || cookieToken;

    if (token) {
      const tokenHash = await sha256Hex(token);
      const sess = await env.DB.prepare(
        `SELECT user_id, expires_at, revoked_at FROM user_sessions WHERE token_hash = ? LIMIT 1`
      )
        .bind(tokenHash)
        .first<{ user_id: number; expires_at: string; revoked_at: string | null }>();
      if (sess && !sess.revoked_at && new Date(sess.expires_at).getTime() > Date.now()) {
        const user = await loadUserWithRbac(env, Number(sess.user_id));
        if (user && user.status === 'active') return user;
      }
    }

    // 2. Fallback: verify legacy canvas_admin signed cookie so existing admin sessions keep working
    const legacyToken = getCookieValue(request, LEGACY_ADMIN_COOKIE_NAME);
    if (legacyToken && typeof env.ADMIN_SESSION_SECRET === 'string' && env.ADMIN_SESSION_SECRET.length >= 32) {
      const parts = legacyToken.split('.');
      if (parts.length === 4) {
        const [idStr, expStr, nonce, sigStr] = parts;
        const id = Number(idStr);
        const exp = Number(expStr);
        if (Number.isSafeInteger(id) && id > 0 && exp > Math.floor(Date.now() / 1000) && nonce) {
          const expected = await hmacSign(env.ADMIN_SESSION_SECRET, `${id}.${exp}.${nonce}`);
          if (equalBytes(expected, fromBase64url(sigStr))) {
            const legacyAdmin = await env.DB.prepare(
              'SELECT id, username, password_hash FROM admin_users WHERE id = ? AND is_admin = 1 LIMIT 1'
            )
              .bind(id)
              .first<{ id: number; username: string; password_hash: string }>();
            if (legacyAdmin) return syncLegacyAdminToUser(env, legacyAdmin);
          }
        }
      }
    }
  } catch {
    return null;
  }
  return null;
}

export async function revokeSession(request: Request, env: PeanutEnv): Promise<void> {
  const token = getCookieValue(request, SESSION_COOKIE_NAME);
  if (!token) return;
  const tokenHash = await sha256Hex(token);
  await env.DB.prepare(
    `UPDATE user_sessions SET revoked_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now') WHERE token_hash = ?`
  )
    .bind(tokenHash)
    .run();
}

export function hasPermission(user: AuthUserDTO | null, permission: string): boolean {
  if (!user || user.status !== 'active') return false;
  if (user.roles.includes('super_admin')) return true;
  return user.permissions.includes(permission);
}

export function isAdminUser(user: AuthUserDTO | null): boolean {
  if (!user || user.status !== 'active') return false;
  return (
    user.roles.includes('super_admin') ||
    user.roles.includes('admin') ||
    user.permissions.includes('admin:access')
  );
}

export const requireAuth: MiddlewareHandler<PeanutHonoEnv> = async (c, next) => {
  const user = c.get('user');
  if (!user) {
    return c.json(errPayload('UNAUTHORIZED', '请先登录账号。', c.get('requestId')), 401);
  }
  await next();
};

export function requirePermission(permission: string): MiddlewareHandler<PeanutHonoEnv> {
  return async (c, next) => {
    const user = c.get('user');
    if (!user) {
      return c.json(errPayload('UNAUTHORIZED', '请先登录管理员账号。', c.get('requestId')), 401);
    }
    if (!hasPermission(user, permission)) {
      return c.json(errPayload('FORBIDDEN', '当前账号无权执行该操作。', c.get('requestId')), 403);
    }
    await next();
  };
}

export async function verifyTurnstile(token: string | undefined, env: PeanutEnv, ip?: string): Promise<boolean> {
  if (!env.TURNSTILE_SECRET_KEY) return true; // skip cleanly when Turnstile not configured
  if (!token) return false;
  try {
    const body = new URLSearchParams({
      secret: env.TURNSTILE_SECRET_KEY,
      response: token,
    });
    if (ip) body.set('remoteip', ip);
    const res = await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify', {
      method: 'POST',
      body,
    });
    const data = (await res.json()) as { success?: boolean };
    return Boolean(data.success);
  } catch {
    return false;
  }
}

export async function logAdminAudit(
  env: PeanutEnv,
  params: {
    actor: AuthUserDTO | null;
    action: string;
    targetType: string;
    targetId?: string | number;
    beforeSummary?: string;
    afterSummary?: string;
    requestId: string;
    resultStatus: 'success' | 'failed';
  }
): Promise<void> {
  try {
    await env.DB.prepare(
      `INSERT INTO admin_audit_logs
       (actor_id, actor_name, action, target_type, target_id, before_summary, after_summary, request_id, result_status)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
    )
      .bind(
        params.actor?.id ?? null,
        params.actor?.username || 'system',
        params.action,
        params.targetType,
        String(params.targetId ?? ''),
        (params.beforeSummary || '').slice(0, 400),
        (params.afterSummary || '').slice(0, 400),
        params.requestId,
        params.resultStatus
      )
      .run();
  } catch {
    // audit failures must not swallow business errors
  }
}

export { REFRESH_TTL_SEC, SESSION_TTL_SEC };
