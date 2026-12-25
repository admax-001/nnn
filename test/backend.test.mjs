import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';

const root = path.resolve(import.meta.dirname, '..');

// 1. Verify worker bundle exists and loads cleanly
const workerMod = await import(path.join(root, 'dist-worker', 'worker.mjs'));
const peanutApp = workerMod.peanutApp;
assert.ok(peanutApp && typeof peanutApp.fetch === 'function', 'peanutApp.fetch must exist');

// 2. Build in-memory SQLite D1 adapter with ALL migrations
const sqlite = new DatabaseSync(':memory:');
sqlite.exec('PRAGMA foreign_keys = ON;');
const migDir = path.join(root, 'migrations');
for (const file of fs.readdirSync(migDir).filter(f => f.endsWith('.sql')).sort()) {
  sqlite.exec(fs.readFileSync(path.join(migDir, file), 'utf8'));
}
sqlite.exec(`
  CREATE TABLE IF NOT EXISTS content_analyses (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    mode TEXT NOT NULL DEFAULT 'text', content_type TEXT NOT NULL DEFAULT 'article',
    source_url TEXT NOT NULL DEFAULT '', title TEXT NOT NULL, summary TEXT NOT NULL DEFAULT '',
    overall_verdict TEXT NOT NULL DEFAULT '', auth_score INTEGER NOT NULL DEFAULT 0,
    time_score INTEGER NOT NULL DEFAULT 0, acc_score INTEGER NOT NULL DEFAULT 0,
    result_json TEXT NOT NULL, source_meta_json TEXT NOT NULL DEFAULT '{}',
    created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
  );
`);

const makeStmt = (sql, params = []) => ({
  bind: (...vals) => makeStmt(sql, vals.map(v => (v === undefined ? null : typeof v === 'boolean' ? (v ? 1 : 0) : v))),
  first: async col => {
    const row = sqlite.prepare(sql).get(...params) ?? null;
    if (!row) return null;
    return col !== undefined ? row[col] ?? null : { ...row };
  },
  all: async () => ({ results: sqlite.prepare(sql).all(...params).map(r => ({ ...r })), success: true }),
  run: async () => {
    const info = sqlite.prepare(sql).run(...params);
    return { results: [], success: true, meta: { changes: Number(info.changes || 0), last_row_id: Number(info.lastInsertRowid || 0) } };
  },
});

const env = {
  DB: { prepare: sql => makeStmt(sql) },
  ADMIN_SESSION_SECRET: 'test-session-secret-must-be-at-least-32-chars-long!',
  IMAGE_UPLOAD_STRATEGY: 'imgbed-api',
  IMG_API_URL: 'https://tk.wyzshy.dpdns.org/upload',
  IMG_BASE_URL: 'https://tk.wyzshy.dpdns.org',
  STORAGE_ALLOWED_HOSTS: 'tk.wyzshy.dpdns.org',
};

// Test 1: /api/health envelope
{
  const res = await peanutApp.fetch(new Request('http://127.0.0.1:3000/api/health'), env);
  assert.equal(res.status, 200);
  const body = await res.json();
  assert.equal(body.success, true);
  assert.equal(body.error, null);
  assert.ok(body.requestId);
  assert.equal(body.data.bindings.imgbedTokenConfigured, false);
}

// Test 2: RBAC blocks unauthenticated admin access
{
  const res = await peanutApp.fetch(new Request('http://127.0.0.1:3000/api/v1/admin/dashboard'), env);
  assert.equal(res.status, 401);
  const body = await res.json();
  assert.equal(body.success, false);
  assert.equal(body.error.code, 'UNAUTHORIZED');
}

// Test 3: Storage status never exposes token and reports unconfigured honestly
{
  const res = await peanutApp.fetch(new Request('http://127.0.0.1:3000/api/v1/storage/status'), env);
  assert.equal(res.status, 200);
  const body = await res.json();
  assert.equal(body.data.tokenConfigured, false);
  assert.equal(body.data.apiUrl, 'https://tk.wyzshy.dpdns.org/upload');
  assert.ok(!('token' in body.data) && !('IMG_API_TOKEN' in body.data));
}

// Test 4: First-run bootstrap super_admin -> login lock -> create event -> timeline -> 3+1 rumor_inference flag
{
  const boot = await peanutApp.fetch(
    new Request('http://127.0.0.1:3000/api/v1/auth/bootstrap', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Origin: 'http://127.0.0.1:3000' },
      body: JSON.stringify({ username: 'admin_test', password: 'StrongPassword123!' }),
    }),
    env
  );
  assert.equal(boot.status, 201);
  const bootBody = await boot.json();
  const token = bootBody.data.token;
  assert.ok(token);

  // Second bootstrap must fail with 409
  const boot2 = await peanutApp.fetch(
    new Request('http://127.0.0.1:3000/api/v1/auth/bootstrap', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Origin: 'http://127.0.0.1:3000' },
      body: JSON.stringify({ username: 'other_admin', password: 'StrongPassword123!' }),
    }),
    env
  );
  assert.equal(boot2.status, 409);

  // Admin dashboard returns real D1 data
  const dash = await peanutApp.fetch(
    new Request('http://127.0.0.1:3000/api/v1/admin/dashboard?days=7', {
      headers: { Authorization: `Bearer ${token}` },
    }),
    env
  );
  assert.equal(dash.status, 200);
  const dashBody = await dash.json();
  assert.equal(dashBody.data.users.total, 1);

  // Create event + rumor_inference section forced is_speculation=1
  const evtRes = await peanutApp.fetch(
    new Request('http://127.0.0.1:3000/api/v1/events', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify({ title: '测试热点事件', summary: '用于自动化后端测试', lifecycleStatus: 'tracking' }),
    }),
    env
  );
  assert.equal(evtRes.status, 201);
  const evtId = (await evtRes.json()).data.id;

  const secRes = await peanutApp.fetch(
    new Request(`http://127.0.0.1:3000/api/v1/analysis/events/${evtId}/sections/rumor_inference`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify({ contentMd: '待核实猜测示例', evidenceGapNote: '缺少原始文件' }),
    }),
    env
  );
  assert.equal(secRes.status, 200);
  const secBody = await secRes.json();
  assert.equal(secBody.data.sections[0].is_speculation, 1);

  // Upload probe without token fails honestly with TOKEN_MISSING
  const probe = await peanutApp.fetch(
    new Request('http://127.0.0.1:3000/api/v1/storage/test-connection', {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}` },
    }),
    env
  );
  assert.equal(probe.status, 502);
  const probeBody = await probe.json();
  assert.equal(probeBody.data.ok, false);
  assert.equal(probeBody.data.errorCode, 'TOKEN_MISSING');

  // Registering non-allowlisted URL must be blocked (SSRF protection)
  const badReg = await peanutApp.fetch(
    new Request('http://127.0.0.1:3000/api/v1/storage/files/register', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify({ externalUrl: 'http://169.254.169.254/latest/meta-data', fileName: 'evil.mp4' }),
    }),
    env
  );
  assert.equal(badReg.status, 400);

  // Registering valid allowlisted video URL succeeds
  const okReg = await peanutApp.fetch(
    new Request('http://127.0.0.1:3000/api/v1/storage/files/register', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify({
        externalUrl: 'https://tk.wyzshy.dpdns.org/file/s-z/1796069596782_bb.mp4',
        fileName: '1796069596782_bb.mp4',
        mimeType: 'video/mp4',
      }),
    }),
    env
  );
  assert.equal(okReg.status, 201);
}

// Test 5: OpenAPI 3.1 JSON available
{
  const res = await peanutApp.fetch(new Request('http://127.0.0.1:3000/api/v1/openapi.json'), env);
  assert.equal(res.status, 200);
  const spec = await res.json();
  assert.equal(spec.openapi, '3.1.0');
  assert.ok(spec.paths['/storage/upload/image']);
}

console.log('✅ All Peanut Hono backend, RBAC, storage allowlist, 3+1 speculation, and OpenAPI tests passed!');
