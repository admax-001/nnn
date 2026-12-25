#!/usr/bin/env node
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { DatabaseSync } from 'node:sqlite';

const __filename = fileURLToPath(import.meta.url);
const ROOT = path.dirname(__filename);
const DIST = path.join(ROOT, 'dist');
const FUNCTIONS_DIR = path.join(ROOT, 'functions');
const MIGRATIONS_DIR = path.join(ROOT, 'migrations');
const POSTS_DIR = path.join(ROOT, 'content', 'posts');

const HOST = '0.0.0.0';
const PORT = Number(process.env.PORT) || 3000;

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.gif': 'image/gif',
  '.webp': 'image/webp',
  '.ico': 'image/x-icon',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
  '.txt': 'text/plain; charset=utf-8',
  '.xml': 'application/xml; charset=utf-8',
  '.map': 'application/json; charset=utf-8',
};

function slugify(value) {
  return String(value || '')
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '') || 'post';
}

function normalizeParam(value) {
  if (value === undefined) return null;
  if (typeof value === 'boolean') return value ? 1 : 0;
  return value;
}

/**
 * Wraps Node.js 22 built-in SQLite (in-memory) with the Cloudflare D1 API surface.
 */
function createD1Adapter(sqliteDb) {
  function makeStatement(sql, boundValues = []) {
    const stmtObj = {
      _sql: sql,
      _params: boundValues,
      bind(...values) {
        return makeStatement(sql, values.map(normalizeParam));
      },
      async first(colName) {
        const stmt = sqliteDb.prepare(this._sql);
        const row = stmt.get(...this._params) ?? null;
        if (!row) return null;
        if (colName !== undefined) return row[colName] ?? null;
        return { ...row };
      },
      async all() {
        const stmt = sqliteDb.prepare(this._sql);
        const rows = stmt.all(...this._params).map(r => ({ ...r }));
        return { results: rows, success: true, meta: { changes: 0, last_row_id: 0 } };
      },
      async run() {
        const stmt = sqliteDb.prepare(this._sql);
        const info = stmt.run(...this._params);
        return {
          results: [],
          success: true,
          meta: {
            changes: Number(info.changes ?? 0),
            last_row_id: Number(info.lastInsertRowid ?? 0),
          },
        };
      },
      async raw() {
        const stmt = sqliteDb.prepare(this._sql);
        return stmt.all(...this._params).map(r => Object.values(r));
      },
    };
    return stmtObj;
  }

  return {
    prepare(sql) {
      return makeStatement(sql);
    },
    async batch(statements) {
      sqliteDb.exec('BEGIN');
      try {
        const results = [];
        for (const s of statements) {
          const isSelect = /^\s*(SELECT|PRAGMA|WITH)\b/i.test(s._sql);
          if (isSelect) {
            results.push(await s.all());
          } else {
            results.push(await s.run());
          }
        }
        sqliteDb.exec('COMMIT');
        return results;
      } catch (err) {
        sqliteDb.exec('ROLLBACK');
        throw err;
      }
    },
    async exec(sql) {
      sqliteDb.exec(sql);
      return { count: 1, duration: 0 };
    },
  };
}

function initDatabase() {
  const sqliteDb = new DatabaseSync(':memory:');
  sqliteDb.exec('PRAGMA foreign_keys = ON;');

  if (fs.existsSync(MIGRATIONS_DIR)) {
    const migrationFiles = fs
      .readdirSync(MIGRATIONS_DIR)
      .filter(name => name.endsWith('.sql'))
      .sort();
    for (const file of migrationFiles) {
      const sql = fs.readFileSync(path.join(MIGRATIONS_DIR, file), 'utf8');
      sqliteDb.exec(sql);
    }
  }

  sqliteDb.exec(`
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
    );
  `);

  seedInitialData(sqliteDb);
  return { db: createD1Adapter(sqliteDb), sqliteDb };
}

function parseMarkdownPost(filePath) {
  const raw = fs.readFileSync(filePath, 'utf8').replace(/\r/g, '');
  const match = raw.match(/^---\n([\s\S]*?)\n---\n?([\s\S]*)$/);
  if (!match) return null;
  const meta = {};
  for (const line of match[1].split('\n')) {
    const pair = line.match(/^([\w-]+):\s*(.*)$/);
    if (pair) meta[pair[1]] = pair[2].trim();
  }
  const tags = (meta.tags || '[]')
    .replace(/^\[|\]$/g, '')
    .split(',')
    .map(s => s.trim().replace(/^['"]|['"]$/g, ''))
    .filter(Boolean);
  const title = meta.title || path.basename(filePath, '.md');
  const body = match[2].trim();
  const slug = slugify(meta.slug || title);
  const date = meta.date || '2026-01-01';
  const publishedAt = /^\d{4}-\d{2}-\d{2}$/.test(date) ? `${date}T00:00:00.000Z` : date;
  const cjkCount = (body.match(/[\u4e00-\u9fff]/g) || []).length;
  const wordCount = body.replace(/[\u4e00-\u9fff]/g, ' ').split(/\s+/).filter(Boolean).length;
  const minutes = Math.max(1, Math.ceil((cjkCount / 320) + (wordCount / 220)));
  return {
    slug,
    title,
    summary: meta.summary || '',
    content_md: body,
    tags,
    minutes,
    published_at: publishedAt,
  };
}

function seedInitialData(sqliteDb) {
  const insertPost = sqliteDb.prepare(`
    INSERT OR IGNORE INTO posts (slug, type, title, summary, content_md, tags, draft, minutes, published_at)
    VALUES (?, 'post', ?, ?, ?, ?, 0, ?, ?)
  `);
  const insertTag = sqliteDb.prepare(`
    INSERT OR IGNORE INTO tags (slug, name, description, sort_order, enabled)
    VALUES (?, ?, '', ?, 1)
  `);
  const insertPostTag = sqliteDb.prepare(`
    INSERT OR IGNORE INTO post_tags (post_slug, tag_id)
    VALUES (?, ?)
  `);
  const findTag = sqliteDb.prepare('SELECT id FROM tags WHERE name = ?');

  const seenTags = new Map();
  if (fs.existsSync(POSTS_DIR)) {
    const files = fs.readdirSync(POSTS_DIR).filter(f => f.endsWith('.md')).sort();
    for (const file of files) {
      const post = parseMarkdownPost(path.join(POSTS_DIR, file));
      if (!post) continue;
      insertPost.run(
        post.slug,
        post.title,
        post.summary,
        post.content_md,
        JSON.stringify(post.tags),
        post.minutes,
        post.published_at
      );
      for (const tag of post.tags) {
        if (!seenTags.has(tag)) {
          seenTags.set(tag, seenTags.size);
          insertTag.run(slugify(tag), tag, seenTags.get(tag));
        }
        const tagRow = findTag.get(tag);
        if (tagRow) insertPostTag.run(post.slug, tagRow.id);
      }
    }
  }

  const insertSkill = sqliteDb.prepare(`
    INSERT OR IGNORE INTO skills (name, command, description, category, state, sort_order, enabled)
    VALUES (?, ?, ?, ?, 'ready', ?, 1)
  `);
  const defaultSkills = [
    ['搜索文章', '/搜索 ', '在画布中找到相关主题', '探索', 1],
    ['提炼摘要', '/摘要 ', '快速回顾文章核心想法', '理解', 2],
    ['发现关联', '/关联 ', '看看哪些文章彼此呼应', '连接', 3],
    ['阅读路径', '/路径 ', '从入门到深入循序探索', '探索', 4],
  ];
  for (const [name, command, description, category, sortOrder] of defaultSkills) {
    insertSkill.run(name, command, description, category, sortOrder);
  }

  sqliteDb.prepare(`
    INSERT OR IGNORE INTO settings (key, value)
    VALUES ('announcement', ?)
  `).run(JSON.stringify({ id: 'announcement', text: '', enabled: false }));

  seedOptionalAdmin(sqliteDb);
}

function readLocalSeedValue(key) {
  if (typeof process.env[key] === 'string' && process.env[key].trim()) {
    return process.env[key].trim();
  }
  const envLocalPath = path.join(ROOT, '.env.local');
  if (!fs.existsSync(envLocalPath)) return '';
  const lines = fs.readFileSync(envLocalPath, 'utf8').split(/\r?\n/);
  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;
    const eq = trimmed.indexOf('=');
    if (eq === -1) continue;
    const k = trimmed.slice(0, eq).trim();
    if (k === key) return trimmed.slice(eq + 1).trim();
  }
  return '';
}

function seedOptionalAdmin(sqliteDb) {
  const existing = sqliteDb.prepare('SELECT id FROM admin_users WHERE is_admin = 1 LIMIT 1').get();
  if (existing) return;
  const username = readLocalSeedValue('ADMIN_SEED_USERNAME');
  const passwordHash = readLocalSeedValue('ADMIN_SEED_PASSWORD_HASH');
  if (!username || !passwordHash) return;
  if (!/^[a-zA-Z0-9._-]{3,48}$/.test(username)) return;
  if (!passwordHash.startsWith('pbkdf2-sha256$')) return;
  sqliteDb.prepare(
    'INSERT OR IGNORE INTO admin_users (username, password_hash, is_admin) VALUES (?, ?, 1)'
  ).run(username, passwordHash);
}

function collectFunctionFiles(dir) {
  if (!fs.existsSync(dir)) return [];
  const entries = fs.readdirSync(dir, { withFileTypes: true });
  const files = [];
  for (const entry of entries) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      files.push(...collectFunctionFiles(full));
    } else if (entry.isFile() && entry.name.endsWith('.js') && !entry.name.startsWith('_')) {
      files.push(full);
    }
  }
  return files;
}

function buildRouteEntry(filePath, mod) {
  const rel = path.relative(FUNCTIONS_DIR, filePath).replace(/\\/g, '/').replace(/\.js$/, '');
  const rawSegments = rel.split('/').filter(Boolean);
  if (rawSegments[rawSegments.length - 1] === 'index') rawSegments.pop();

  const paramNames = [];
  let staticWeight = 0;
  const regexParts = rawSegments.map(seg => {
    const match = seg.match(/^\[([^\]]+)\]$/);
    if (match) {
      paramNames.push(match[1]);
      return '([^/]+)';
    }
    staticWeight += 1;
    return seg.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  });

  const pattern = new RegExp(`^/${regexParts.join('/')}/?$`);
  return {
    rel,
    pattern,
    paramNames,
    segmentCount: rawSegments.length,
    staticWeight,
    mod,
  };
}

async function loadRoutes() {
  const files = collectFunctionFiles(FUNCTIONS_DIR);
  const routes = [];
  for (const file of files) {
    const mod = await import(pathToFileURL(file).href);
    routes.push(buildRouteEntry(file, mod));
  }
  routes.sort((a, b) => {
    if (b.staticWeight !== a.staticWeight) return b.staticWeight - a.staticWeight;
    return b.segmentCount - a.segmentCount;
  });
  return routes;
}

function matchRoute(routes, pathname) {
  for (const route of routes) {
    const match = pathname.match(route.pattern);
    if (match) {
      const params = {};
      route.paramNames.forEach((name, idx) => {
        try {
          params[name] = decodeURIComponent(match[idx + 1]);
        } catch {
          params[name] = match[idx + 1];
        }
      });
      return { route, params };
    }
  }
  return null;
}

function buildEnv(db) {
  const fallbackSessionSecret =
    process.env.ADMIN_SESSION_SECRET && process.env.ADMIN_SESSION_SECRET.length >= 32
      ? process.env.ADMIN_SESSION_SECRET
      : crypto.randomBytes(32).toString('hex');

  return {
    ...process.env,
    IMAGE_UPLOAD_STRATEGY: process.env.IMAGE_UPLOAD_STRATEGY || 'imgbed-api',
    IMG_API_URL: process.env.IMG_API_URL || 'https://tk.wyzshy.dpdns.org/upload',
    IMG_BASE_URL: process.env.IMG_BASE_URL || 'https://tk.wyzshy.dpdns.org',
    MAX_IMAGE_SIZE_MB: process.env.MAX_IMAGE_SIZE_MB || '5',
    MAX_VIDEO_SIZE_MB: process.env.MAX_VIDEO_SIZE_MB || '25',
    DB: db,
    ADMIN_SESSION_SECRET: fallbackSessionSecret,
    ...(process.env.ADMIN_BOOTSTRAP_TOKEN ? {} : { ALLOW_FIRST_RUN_SETUP: 'true' }),
  };
}

function readNodeRequestBody(req) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    req.on('data', chunk => chunks.push(chunk));
    req.on('end', () => resolve(Buffer.concat(chunks)));
    req.on('error', reject);
  });
}

async function toWebRequest(req, pathnameAndSearch) {
  const protoHeader = String(req.headers['x-forwarded-proto'] || '').split(',')[0].trim();
  const protocol = protoHeader === 'https' ? 'https' : 'http';
  const host =
    String(req.headers['x-forwarded-host'] || '').split(',')[0].trim() ||
    req.headers.host ||
    `127.0.0.1:${PORT}`;
  const url = `${protocol}://${host}${pathnameAndSearch}`;

  const headers = new Headers();
  for (const [key, value] of Object.entries(req.headers)) {
    if (value === undefined) continue;
    if (Array.isArray(value)) {
      for (const item of value) headers.append(key, item);
    } else {
      headers.set(key, value);
    }
  }

  const method = (req.method || 'GET').toUpperCase();
  const hasBody = method !== 'GET' && method !== 'HEAD';
  const body = hasBody ? await readNodeRequestBody(req) : undefined;
  return new Request(url, { method, headers, body });
}

async function sendWebResponse(res, webResponse) {
  res.statusCode = webResponse.status;
  const setCookies =
    typeof webResponse.headers.getSetCookie === 'function'
      ? webResponse.headers.getSetCookie()
      : [];

  for (const [key, value] of webResponse.headers.entries()) {
    if (key.toLowerCase() === 'set-cookie') continue;
    res.setHeader(key, value);
  }
  if (setCookies.length) {
    res.setHeader('set-cookie', setCookies);
  }

  const arrayBuffer = await webResponse.arrayBuffer();
  res.end(Buffer.from(arrayBuffer));
}

function resolveStaticFile(pathname) {
  let decoded;
  try {
    decoded = decodeURIComponent(pathname);
  } catch {
    return null;
  }
  if (decoded.includes('\0')) return null;

  const target = path.resolve(DIST, '.' + path.posix.normalize('/' + decoded));
  if (target !== DIST && !target.startsWith(DIST + path.sep)) return null;

  if (fs.existsSync(target) && fs.statSync(target).isFile()) {
    return target;
  }
  const indexHtml = path.join(target, 'index.html');
  if (fs.existsSync(indexHtml) && fs.statSync(indexHtml).isFile()) {
    return indexHtml;
  }
  const htmlSibling = target + '.html';
  if (fs.existsSync(htmlSibling) && fs.statSync(htmlSibling).isFile()) {
    return htmlSibling;
  }
  return null;
}

function sendStaticFile(req, res, filePath) {
  const ext = path.extname(filePath).toLowerCase();
  const contentType = MIME_TYPES[ext] || 'application/octet-stream';
  res.setHeader('Content-Type', contentType);
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  if (filePath.includes(`${path.sep}assets${path.sep}`)) {
    res.setHeader('Cache-Control', 'public, max-age=3600');
  } else {
    res.setHeader('Cache-Control', 'no-cache');
  }
  if ((req.method || 'GET').toUpperCase() === 'HEAD') {
    res.statusCode = 200;
    res.end();
    return;
  }
  const stream = fs.createReadStream(filePath);
  stream.on('error', () => {
    if (!res.headersSent) {
      res.statusCode = 500;
      res.end('Internal Server Error');
    }
  });
  stream.pipe(res);
}

function escapeHtmlServer(value = '') {
  return String(value).replace(/[&<>"']/g, ch => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;',
  })[ch]);
}

function renderBasicMarkdown(source = '') {
  const inline = text => escapeHtmlServer(text)
    .replace(/`([^`]+)`/g, '<code>$1</code>')
    .replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')
    .replace(/\*([^*]+)\*/g, '<em>$1</em>')
    .replace(/\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)/g, '<a href="$2" rel="noopener noreferrer">$1</a>');
  return String(source || '')
    .replace(/\r\n/g, '\n')
    .split(/\n\s*\n/)
    .map(block => {
      const text = block.trim();
      if (!text) return '';
      const heading = text.match(/^(#{1,3})\s+(.+)$/);
      if (heading) return `<h${heading[1].length}>${inline(heading[2])}</h${heading[1].length}>`;
      if (/^[-*]\s/m.test(text)) {
        const items = text.split('\n').map(line => line.match(/^[-*]\s+(.+)/)).filter(Boolean);
        return `<ul>${items.map(m => `<li>${inline(m[1])}</li>`).join('')}</ul>`;
      }
      if (/^>\s?/.test(text)) return `<blockquote>${inline(text.replace(/^>\s?/gm, ''))}</blockquote>`;
      return `<p>${inline(text).replace(/\n/g, '<br>')}</p>`;
    })
    .join('\n');
}

function renderLiveArticlePage(row) {
  let tags = [];
  try { tags = JSON.parse(row.tags || '[]'); } catch { tags = []; }
  const dateStr = String(row.published_at || row.updated_at || '').slice(0, 10);
  const minutes = Math.max(1, Number(row.minutes || 1));
  const tagsHtml = (Array.isArray(tags) ? tags : [])
    .map(tag => `<a class="tag" href="/#tag=${encodeURIComponent(tag)}">${escapeHtmlServer(tag)}</a>`)
    .join(' ');
  const dynamicPayload = JSON.stringify({ slug: row.slug }).replace(/</g, '\\u003c');
  return `<!doctype html>
<html lang="zh-CN">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="theme-color" content="#ffffff">
<meta name="description" content="${escapeHtmlServer(row.summary || '')}">
<title>${escapeHtmlServer(row.title || row.slug)} · 画布</title>
<link rel="stylesheet" href="/assets/site.css">
<link rel="stylesheet" href="/assets/markdown-content.css">
<link rel="stylesheet" href="/assets/site-sync.css">
<script defer src="/assets/app.js"></script>
<script defer src="/assets/markdown-renderer.js"></script>
<script defer src="/assets/dynamic-post.js"></script>
<script defer src="/assets/site-sync.js"></script>
</head>
<body class="article-page">
<header class="article-top"><a class="brand" href="/admin/canvas/" aria-label="画布首页"><span class="brand-mark">画</span><span>画布<span class="brand-dot">.</span></span></a><a class="back-link" href="/admin/canvas/">← 返回画布</a></header>
<main class="article-main">
  <div class="article-meta">${escapeHtmlServer(dateStr)} <span>·</span> ${minutes} 分钟阅读</div>
  <h1>${escapeHtmlServer(row.title || row.slug)}</h1>
  <p class="article-deck">${escapeHtmlServer(row.summary || '')}</p>
  <div class="article-tags">${tagsHtml}</div>
  <article class="prose markdown-body">${renderBasicMarkdown(row.content_md || '')}</article>
  <a class="back-to-canvas" href="/admin/canvas/">在画布中继续探索 <span>↗</span></a>
</main>
<footer class="article-footer">画布 — 让想法彼此连接。</footer>
<script type="application/json" id="dynamic-post">${dynamicPayload}</script>
</body>
</html>`;
}

function sendHtmlResponse(req, res, statusCode, html) {
  res.statusCode = statusCode;
  res.setHeader('Content-Type', 'text/html; charset=utf-8');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader('Cache-Control', 'no-store');
  if ((req.method || 'GET').toUpperCase() === 'HEAD') {
    res.end();
    return;
  }
  res.end(html);
}

async function start() {
  const { db, sqliteDb } = initDatabase();
  const env = buildEnv(db);
  const { default: worker } = await import('./dist-worker/worker.mjs');

  const server = http.createServer(async (req, res) => {
    const rawUrl = req.url || '/';
    let parsedUrl;
    try {
      parsedUrl = new URL(rawUrl, `http://127.0.0.1:${PORT}`);
    } catch {
      res.statusCode = 400;
      res.end('Bad Request');
      return;
    }

    const pathname = parsedUrl.pathname;

    if (pathname.startsWith('/api/')) {
      try {
        const request = await toWebRequest(req, parsedUrl.pathname + parsedUrl.search);
        const ctx = {
          waitUntil() {},
          passThroughOnException() {},
        };
        const response = await worker.fetch(request, env, ctx);
        await sendWebResponse(res, response);
      } catch (err) {
        console.error('[server] Worker API error on', pathname, err);
        if (!res.headersSent) {
          res.statusCode = 500;
          res.setHeader('Content-Type', 'application/json; charset=utf-8');
          res.end(JSON.stringify({ success: false, error: { code: 'INTERNAL_ERROR', message: '服务处理请求时发生异常。' } }));
        }
      }
      return;
    }

    const blogMatch = pathname.match(/^\/blog\/([a-z0-9]+(?:-[a-z0-9]+)*)\/?$/);
    if (blogMatch) {
      const slug = blogMatch[1];
      try {
        const row = sqliteDb.prepare(
          "SELECT slug, title, summary, content_md, tags, draft, deleted_at, scheduled_at, minutes, published_at, updated_at FROM posts WHERE type = 'post' AND slug = ? LIMIT 1"
        ).get(slug);
        const nowIso = new Date().toISOString();
        const isUnpublished = row && (
          Number(row.draft) === 1 ||
          row.deleted_at !== null ||
          (row.scheduled_at && String(row.scheduled_at) > nowIso)
        );
        if (isUnpublished) {
          sendHtmlResponse(req, res, 404, `<!doctype html><html lang="zh-CN"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>文章未发布 · 画布</title><link rel="stylesheet" href="/assets/site.css"></head><body class="article-page"><main class="article-main"><div class="article-meta">404</div><h1>这篇文章暂不可见</h1><p class="article-deck">文章可能处于草稿状态、定时发布中或已移入回收站。</p><a class="back-to-canvas" href="/admin/canvas/">返回画布 <span>↗</span></a></main></body></html>`);
          return;
        }
        const staticPostFile = resolveStaticFile(pathname);
        if (!staticPostFile && row) {
          sendHtmlResponse(req, res, 200, renderLiveArticlePage(row));
          return;
        }
        if (staticPostFile) {
          sendStaticFile(req, res, staticPostFile);
          return;
        }
      } catch (err) {
        console.error('[server] Dynamic blog lookup error:', slug, err);
      }
    }

    const staticFile = resolveStaticFile(pathname);
    if (staticFile) {
      sendStaticFile(req, res, staticFile);
      return;
    }

    if (pathname === '/' || !path.extname(pathname)) {
      const fallback = path.join(DIST, 'index.html');
      if (fs.existsSync(fallback)) {
        sendStaticFile(req, res, fallback);
        return;
      }
    }

    res.statusCode = 404;
    res.setHeader('Content-Type', 'text/plain; charset=utf-8');
    res.end('Not Found');
  });

  server.listen(PORT, HOST, () => {
    console.log(`Peanut Hono+D1 server listening on http://${HOST}:${PORT} (in-memory SQLite D1 via dist-worker/worker.mjs)`);
  });
}

start().catch(err => {
  console.error('[server] Failed to start:', err);
  process.exit(1);
});
