'use strict';

import { success } from './_contract.js';
import { json, methodNotAllowed, requireDb, serverError } from './auth/_auth.js';

const DEFAULTS = {
  workbench_music: [],
  workbench_honors: [],
  workbench_albums: [],
  workbench_hero_bg: [],
  workbench_profile: {
    name: '站点作者',
    avatarUrl: '',
    bio: '',
    skills: [],
    socials: [],
  },
  workbench_guestbook: {
    title: '留言板',
    description: '',
    twikooEnvId: '',
    twikooAdminUrl: '',
    enabled: false,
  },
  workbench_site_settings: {
    siteName: '画布.',
    subtitle: '让想法，彼此连接。',
    iconUrl: '',
    defaultFont: 'system',
    themeDefault: 'light',
    footerText: '画布 — 让想法彼此连接。',
  },
  workbench_friends_meta: {},
};

function parseJson(raw, fallback) {
  if (!raw) return fallback;
  try { return JSON.parse(raw); } catch (_) { return fallback; }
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
    createdAt: row.created_at,
  };
}

export async function onRequest({ request, env }) {
  if (request.method !== 'GET') return methodNotAllowed('GET');
  try {
    const db = requireDb(env);
    const keys = Object.keys(DEFAULTS);
    const placeholders = keys.map(() => '?').join(', ');

    const [settingRows, momentRows, friendRows] = await Promise.all([
      db.prepare(`SELECT key, value FROM settings WHERE key IN (${placeholders})`).bind(...keys).all(),
      db.prepare('SELECT id, body, created_at FROM moments WHERE published = 1 ORDER BY created_at DESC, id DESC LIMIT 30').all(),
      db.prepare('SELECT id, name, avatar, description, url, sort_order FROM friends WHERE enabled = 1 ORDER BY sort_order ASC, id ASC').all(),
    ]);

    const settings = { ...DEFAULTS };
    for (const row of settingRows.results || []) {
      if (row.key in DEFAULTS) {
        settings[row.key] = parseJson(row.value, DEFAULTS[row.key]);
      }
    }

    const friendsMeta = settings.workbench_friends_meta || {};
    const friends = (friendRows.results || []).map(row => {
      const meta = friendsMeta[String(row.id)] || {};
      return {
        id: Number(row.id),
        name: row.name,
        avatar: row.avatar || '',
        description: row.description || '',
        url: row.url,
        tag: typeof meta.tag === 'string' ? meta.tag : '',
        color: typeof meta.color === 'string' ? meta.color : '#38aebe',
      };
    });

    const heroBg = (Array.isArray(settings.workbench_hero_bg) ? settings.workbench_hero_bg : [])
      .filter(item => item && item.enabled !== false && item.url);

    return json(success({
      music: Array.isArray(settings.workbench_music) ? settings.workbench_music : [],
      honors: Array.isArray(settings.workbench_honors) ? settings.workbench_honors : [],
      albums: Array.isArray(settings.workbench_albums) ? settings.workbench_albums : [],
      heroBg,
      profile: settings.workbench_profile || DEFAULTS.workbench_profile,
      guestbook: {
        title: settings.workbench_guestbook?.title || '留言板',
        description: settings.workbench_guestbook?.description || '',
        twikooEnvId: settings.workbench_guestbook?.twikooEnvId || '',
        enabled: Boolean(settings.workbench_guestbook?.enabled),
      },
      siteSettings: settings.workbench_site_settings || DEFAULTS.workbench_site_settings,
      moments: (momentRows.results || []).map(mapMoment),
      friends,
    }), 200, { 'Cache-Control': 'no-store' });
  } catch (_) {
    return serverError();
  }
}
