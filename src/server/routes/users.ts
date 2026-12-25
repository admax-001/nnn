import { Hono } from 'hono';
import { z } from 'zod';
import type { PeanutHonoEnv } from '../env';
import { errPayload, okPayload } from '../../shared/response';
import { requireAuth } from '../auth/security';
import { nowIso } from '../utils/security';

const updateMeSchema = z.object({
  displayName: z.string().trim().min(1).max(40).optional(),
  bio: z.string().trim().max(240).optional(),
  avatarUrl: z.string().trim().max(500).optional(),
});

const commentSchema = z.object({
  eventId: z.number().int().positive(),
  body: z.string().trim().min(1).max(1000),
});

export const usersRoutes = new Hono<PeanutHonoEnv>();

usersRoutes.get('/me', requireAuth, c => {
  return c.json(okPayload(c.get('user'), c.get('requestId')));
});

usersRoutes.patch('/me', requireAuth, async c => {
  const user = c.get('user')!;
  const parsed = updateMeSchema.safeParse(await c.req.json().catch(() => null));
  if (!parsed.success) return c.json(errPayload('VALIDATION_ERROR', '资料格式无效。', c.get('requestId')), 400);
  const d = parsed.data;
  await c.env.DB.prepare(
    `UPDATE users SET display_name = ?, bio = ?, avatar_url = ?, updated_at = ? WHERE id = ?`
  )
    .bind(d.displayName ?? user.displayName, d.bio ?? user.bio, d.avatarUrl ?? user.avatarUrl, nowIso(), user.id)
    .run();
  return c.json(
    okPayload(
      { ...user, displayName: d.displayName ?? user.displayName, bio: d.bio ?? user.bio, avatarUrl: d.avatarUrl ?? user.avatarUrl },
      c.get('requestId')
    )
  );
});

usersRoutes.get('/me/favorites', requireAuth, async c => {
  const user = c.get('user')!;
  const rows = await c.env.DB.prepare(
    `SELECT f.id, f.target_type, f.target_id, f.created_at, e.title AS event_title, e.cover_url, e.truth_status
     FROM favorites f
     LEFT JOIN events e ON f.target_type = 'event' AND e.id = f.target_id
     WHERE f.user_id = ?
     ORDER BY f.created_at DESC LIMIT 100`
  )
    .bind(user.id)
    .all();
  return c.json(okPayload({ items: rows.results || [] }, c.get('requestId')));
});

usersRoutes.post('/me/favorites', requireAuth, async c => {
  const user = c.get('user')!;
  const body = (await c.req.json().catch(() => null)) as { targetType?: 'event' | 'report'; targetId?: number } | null;
  const targetType = body?.targetType === 'report' ? 'report' : 'event';
  const targetId = Number(body?.targetId || 0);
  if (!Number.isSafeInteger(targetId) || targetId < 1) {
    return c.json(errPayload('VALIDATION_ERROR', '目标 ID 无效。', c.get('requestId')), 400);
  }
  await c.env.DB.prepare('INSERT OR IGNORE INTO favorites (user_id, target_type, target_id) VALUES (?, ?, ?)')
    .bind(user.id, targetType, targetId)
    .run();
  return c.json(okPayload({ saved: true, targetType, targetId }, c.get('requestId')), 201);
});

usersRoutes.delete('/me/favorites/:targetId', requireAuth, async c => {
  const user = c.get('user')!;
  const targetId = Number(c.req.param('targetId'));
  await c.env.DB.prepare('DELETE FROM favorites WHERE user_id = ? AND target_id = ?').bind(user.id, targetId).run();
  return c.json(okPayload({ deleted: true, targetId }, c.get('requestId')));
});

usersRoutes.get('/me/notifications', requireAuth, async c => {
  const user = c.get('user')!;
  const rows = await c.env.DB.prepare(
    'SELECT * FROM notifications WHERE user_id = ? ORDER BY created_at DESC LIMIT 50'
  ).bind(user.id).all();
  return c.json(okPayload({ items: rows.results || [] }, c.get('requestId')));
});

usersRoutes.post('/comments', requireAuth, async c => {
  const user = c.get('user')!;
  const parsed = commentSchema.safeParse(await c.req.json().catch(() => null));
  if (!parsed.success) return c.json(errPayload('VALIDATION_ERROR', '评论内容无效。', c.get('requestId')), 400);
  const ins = await c.env.DB.prepare(
    `INSERT INTO peanut_comments (event_id, user_id, author_name, body, status) VALUES (?, ?, ?, ?, 'approved')`
  ).bind(parsed.data.eventId, user.id, user.displayName, parsed.data.body).run();
  await c.env.DB.prepare('UPDATE events SET comment_count = comment_count + 1 WHERE id = ?').bind(parsed.data.eventId).run();
  const row = await c.env.DB.prepare('SELECT * FROM peanut_comments WHERE id = ?').bind(Number(ins.meta?.last_row_id)).first();
  return c.json(okPayload(row, c.get('requestId')), 201);
});
