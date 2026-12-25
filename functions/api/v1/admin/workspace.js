'use strict';

import { ERROR_CODES, success } from '../_contract.js';
import { error, getAdminSession, json, methodNotAllowed, requireDb, sameOrigin, serverError } from '../auth/_auth.js';

const SETTING_SECTIONS = {
  music: {
    key: 'workbench_music',
    defaultValue: [
      { id: 'track-1', title: 'Quiet Rain', artist: 'Canvas Studio', audioUrl: '', coverUrl: '' },
    ],
  },
  honors: {
    key: 'workbench_honors',
    defaultValue: [
      { id: 'honor-1', date: '2026-10', title: '个人数字花园上线', issuer: 'Canvas Notes', level: '里程碑' },
    ],
  },
  albums: {
    key: 'workbench_albums',
    defaultValue: [
      { id: 'album-1', name: '日常光影', description: '随手记录的阅读角落与窗景', coverUrl: '', photos: [] },
    ],
  },
  heroBg: {
    key: 'workbench_hero_bg',
    defaultValue: [
      { id: 'bg-1', title: '默认纯白画布', url: '', focusX: 50, focusY: 45, enabled: true },
    ],
  },
  profile: {
    key: 'workbench_profile',
    defaultValue: {
      name: '站点作者',
      avatarUrl: '',
      bio: '安静阅读，自由连接。记录关于设计、阅读与数字花园的长期思考。',
      skills: ['写作', '信息设计', '前端开发', '知识管理'],
      socials: [
        { label: 'GitHub', url: 'https://github.com/admax-001/nnn' },
      ],
    },
  },
  guestbook: {
    key: 'workbench_guestbook',
    defaultValue: {
      title: '留言板',
      description: '欢迎留下阅读反馈、想法或友链申请。',
      twikooEnvId: '',
      twikooAdminUrl: '',
      enabled: true,
    },
  },
  siteSettings: {
    key: 'workbench_site_settings',
    defaultValue: {
      siteName: '画布.',
      subtitle: '让想法，彼此连接。',
      iconUrl: '',
      defaultFont: 'system',
      themeDefault: 'light',
      footerText: '画布 — 让想法彼此连接。',
    },
  },
  friendsMeta: {
    key: 'workbench_friends_meta',
    defaultValue: {},
  },
};

function safeStr(value, max = 500) {
  return typeof value === 'string' ? value.trim().slice(0, max) : '';
}

function safeUrl(value, allowDataImage = false) {
  const text = safeStr(value, allowDataImage ? 350000 : 2048);
  if (!text) return '';
  if (allowDataImage && /^data:image\/(?:png|jpeg|jpg|webp|gif);base64,[A-Za-z0-9+/=]+$/.test(text)) {
    return text;
  }
  if (text.startsWith('/') && !text.startsWith('//')) return text;
  try {
    const parsed = new URL(text);
    if ((parsed.protocol === 'https:' || parsed.protocol === 'http:') && !parsed.username && !parsed.password) {
      return parsed.href;
    }
  } catch (_) {}
  return '';
}

function safeColor(value) {
  const text = safeStr(value, 32);
  return /^#[0-9a-fA-F]{3,8}$/.test(text) ? text : '#38aebe';
}

function safeId(value, fallbackPrefix) {
  const text = safeStr(value, 64).replace(/[^a-zA-Z0-9_-]/g, '');
  return text || `${fallbackPrefix}-${Date.now().toString(36)}`;
}

function sanitizeSection(section, raw) {
  if (section === 'music') {
    if (!Array.isArray(raw)) return null;
    return raw.slice(0, 100).map(item => ({
      id: safeId(item?.id, 'track'),
      title: safeStr(item?.title, 120) || '未命名曲目',
      artist: safeStr(item?.artist, 120),
      audioUrl: safeUrl(item?.audioUrl, false),
      coverUrl: safeUrl(item?.coverUrl, true),
    }));
  }
  if (section === 'honors') {
    if (!Array.isArray(raw)) return null;
    return raw.slice(0, 100).map(item => ({
      id: safeId(item?.id, 'honor'),
      date: safeStr(item?.date, 32),
      title: safeStr(item?.title, 140) || '未命名荣誉',
      issuer: safeStr(item?.issuer, 120),
      level: safeStr(item?.level, 48),
    }));
  }
  if (section === 'albums') {
    if (!Array.isArray(raw)) return null;
    return raw.slice(0, 40).map(item => ({
      id: safeId(item?.id, 'album'),
      name: safeStr(item?.name, 100) || '未命名相册',
      description: safeStr(item?.description, 400),
      coverUrl: safeUrl(item?.coverUrl, true),
      photos: Array.isArray(item?.photos)
        ? item.photos.slice(0, 60).map(photo => ({
            id: safeId(photo?.id, 'photo'),
            caption: safeStr(photo?.caption, 140),
            url: safeUrl(photo?.url, true),
          })).filter(photo => photo.url)
        : [],
    }));
  }
  if (section === 'heroBg') {
    if (!Array.isArray(raw)) return null;
    return raw.slice(0, 20).map(item => ({
      id: safeId(item?.id, 'bg'),
      title: safeStr(item?.title, 100) || '背景图',
      url: safeUrl(item?.url, true),
      focusX: Math.max(0, Math.min(100, Number.isFinite(Number(item?.focusX)) ? Math.round(Number(item.focusX)) : 50)),
      focusY: Math.max(0, Math.min(100, Number.isFinite(Number(item?.focusY)) ? Math.round(Number(item.focusY)) : 50)),
      enabled: Boolean(item?.enabled !== false),
    }));
  }
  if (section === 'profile') {
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
    return {
      name: safeStr(raw.name, 80) || 'Canvas 作者',
      avatarUrl: safeUrl(raw.avatarUrl, true),
      bio: safeStr(raw.bio, 600),
      skills: Array.isArray(raw.skills)
        ? [...new Set(raw.skills.map(s => safeStr(s, 36)).filter(Boolean))].slice(0, 30)
        : [],
      socials: Array.isArray(raw.socials)
        ? raw.socials.slice(0, 20).map(item => ({
            label: safeStr(item?.label, 40),
            url: safeUrl(item?.url, false),
          })).filter(item => item.label && item.url)
        : [],
    };
  }
  if (section === 'guestbook') {
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
    return {
      title: safeStr(raw.title, 80) || '留言板',
      description: safeStr(raw.description, 400),
      twikooEnvId: safeStr(raw.twikooEnvId, 500),
      twikooAdminUrl: safeUrl(raw.twikooAdminUrl, false),
      enabled: Boolean(raw.enabled !== false),
    };
  }
  if (section === 'siteSettings') {
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
    const allowedFonts = new Set(['system', 'serif', 'mono', 'grotesk']);
    return {
      siteName: safeStr(raw.siteName, 64) || '画布.',
      subtitle: safeStr(raw.subtitle, 160),
      iconUrl: safeUrl(raw.iconUrl, true),
      defaultFont: allowedFonts.has(raw.defaultFont) ? raw.defaultFont : 'system',
      themeDefault: raw.themeDefault === 'dark' ? 'dark' : 'light',
      footerText: safeStr(raw.footerText, 180),
    };
  }
  if (section === 'friendsMeta') {
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
    const cleanMeta = {};
    for (const [key, val] of Object.entries(raw).slice(0, 200)) {
      if (!/^\d+$/.test(key) || !val || typeof val !== 'object') continue;
      cleanMeta[key] = {
        tag: safeStr(val.tag, 32),
        color: safeColor(val.color),
      };
    }
    return cleanMeta;
  }
  return null;
}

async function readSetting(db, section) {
  const spec = SETTING_SECTIONS[section];
  const row = await db.prepare('SELECT value, updated_at FROM settings WHERE key = ?').bind(spec.key).first();
  if (!row?.value) return spec.defaultValue;
  try {
    return JSON.parse(row.value);
  } catch (_) {
    return spec.defaultValue;
  }
}

async function writeSetting(db, section, data) {
  const spec = SETTING_SECTIONS[section];
  await db.prepare(`
    INSERT INTO settings (key, value, updated_at)
    VALUES (?, ?, strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
    ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now')
  `).bind(spec.key, JSON.stringify(data)).run();
}

async function readLargeJson(request) {
  if (!(request.headers.get('Content-Type') || '').toLowerCase().includes('application/json')) {
    throw new Error('Content-Type must be application/json');
  }
  const text = await request.text();
  if (new TextEncoder().encode(text).byteLength > 1500000) {
    throw new Error('Payload too large');
  }
  return JSON.parse(text);
}

function mapMoment(row) {
  let body = row.body || '';
  let images = [];
  if (body.startsWith('{') && body.includes('"__canvasMoment":true')) {
    try {
      const parsed = JSON.parse(body);
      body = typeof parsed.text === 'string' ? parsed.text : '';
      images = Array.isArray(parsed.images) ? parsed.images.filter(Boolean) : [];
    } catch (_) {}
  }
  return {
    id: Number(row.id),
    text: body,
    images,
    published: Boolean(row.published),
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export async function onRequest({ request, env }) {
  if (!sameOrigin(request)) return error(ERROR_CODES.FORBIDDEN, '只允许本站同源请求。', 403);
  const user = await getAdminSession(request, env);
  if (!user) return error(ERROR_CODES.UNAUTHORIZED, '请先登录管理员账号。', 401);

  try {
    const db = requireDb(env);
    const url = new URL(request.url);
    const section = url.searchParams.get('section') || '';

    if (section === 'moments') {
      if (request.method === 'GET') {
        const rows = await db.prepare('SELECT id, body, published, created_at, updated_at FROM moments ORDER BY created_at DESC, id DESC LIMIT 100').all();
        return json(success({ items: (rows.results || []).map(mapMoment) }));
      }
      if (request.method === 'DELETE') {
        const id = Number(url.searchParams.get('id'));
        if (!Number.isSafeInteger(id) || id < 1) return error(ERROR_CODES.VALIDATION, '动态 ID 无效。', 422);
        await db.prepare('DELETE FROM moments WHERE id = ?').bind(id).run();
        return json(success({ id, deleted: true }));
      }
      if (request.method === 'POST' || request.method === 'PUT') {
        let payload;
        try { payload = await readLargeJson(request); } catch (_) { return error(ERROR_CODES.VALIDATION, '请求 JSON 无效或过大。', 400); }
        const text = safeStr(payload?.text, 4000);
        const images = Array.isArray(payload?.images)
          ? payload.images.slice(0, 9).map(item => safeUrl(item, true)).filter(Boolean)
          : [];
        if (!text && !images.length) return error(ERROR_CODES.VALIDATION, '动态文字或图片至少填写一项。', 422);
        const published = payload?.published === false ? 0 : 1;
        const encoded = JSON.stringify({ __canvasMoment: true, text, images });
        if (request.method === 'POST') {
          const inserted = await db.prepare('INSERT INTO moments (body, published) VALUES (?, ?)').bind(encoded, published).run();
          const row = await db.prepare('SELECT id, body, published, created_at, updated_at FROM moments WHERE id = ?').bind(inserted.meta.last_row_id).first();
          return json(success(mapMoment(row)), 201);
        }
        const id = Number(payload?.id);
        if (!Number.isSafeInteger(id) || id < 1) return error(ERROR_CODES.VALIDATION, '动态 ID 无效。', 422);
        await db.prepare("UPDATE moments SET body = ?, published = ?, updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now') WHERE id = ?").bind(encoded, published, id).run();
        const row = await db.prepare('SELECT id, body, published, created_at, updated_at FROM moments WHERE id = ?').bind(id).first();
        if (!row) return error(ERROR_CODES.NOT_FOUND, '动态不存在。', 404);
        return json(success(mapMoment(row)));
      }
      return methodNotAllowed('GET, POST, PUT, DELETE');
    }

    if (request.method === 'GET' && !section) {
      const [music, honors, albums, heroBg, profile, guestbook, siteSettings, friendsMeta, momentsRows] = await Promise.all([
        readSetting(db, 'music'),
        readSetting(db, 'honors'),
        readSetting(db, 'albums'),
        readSetting(db, 'heroBg'),
        readSetting(db, 'profile'),
        readSetting(db, 'guestbook'),
        readSetting(db, 'siteSettings'),
        readSetting(db, 'friendsMeta'),
        db.prepare('SELECT id, body, published, created_at, updated_at FROM moments ORDER BY created_at DESC, id DESC LIMIT 100').all(),
      ]);
      return json(success({
        music,
        honors,
        albums,
        heroBg,
        profile,
        guestbook,
        siteSettings,
        friendsMeta,
        moments: (momentsRows.results || []).map(mapMoment),
      }));
    }

    if (!SETTING_SECTIONS[section]) {
      return error(ERROR_CODES.NOT_FOUND, '不支持的工作台模块。', 404);
    }

    if (request.method === 'GET') {
      const value = await readSetting(db, section);
      return json(success({ section, data: value }));
    }

    if (request.method === 'PUT') {
      let body;
      try { body = await readLargeJson(request); } catch (_) { return error(ERROR_CODES.VALIDATION, '请求 JSON 无效或过大。', 400); }
      const cleaned = sanitizeSection(section, body?.data);
      if (cleaned === null) return error(ERROR_CODES.VALIDATION, '提交的数据格式无效。', 422);
      await writeSetting(db, section, cleaned);
      return json(success({ section, data: cleaned, savedAt: new Date().toISOString() }));
    }

    return methodNotAllowed('GET, PUT');
  } catch (_) {
    return serverError();
  }
}
