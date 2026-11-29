import { success, failure, ERROR_CODES } from '../_contract.js';

function json(request, body, init = {}) {
  const origin = request.headers.get('Origin') || '';
  const allowed = origin === 'https://n.wyzshy.dpdns.org' || origin === 'https://n.pages.dev';
  return new Response(JSON.stringify(body), {
    status: init.status || 200,
    headers: {
      'content-type': 'application/json; charset=utf-8',
      'cache-control': 'public, max-age=60',
      'Access-Control-Allow-Origin': allowed ? origin : 'null',
      'Vary': 'Origin',
    },
  });
}

export async function onRequest({ request, env }) {
  if (request.method !== 'GET') return json(request, failure(ERROR_CODES.NOT_FOUND, 'Method not supported'), { status: 405 });
  let items = [];
  if (env?.SITE_SKILLS) {
    try { items = JSON.parse(env.SITE_SKILLS); } catch (_) { items = []; }
  }
  if (!items.length) {
    items = [
      { name: '文章摘要', desc: '快速查看文章主旨', category: 'core', command: '/摘要', state: 'ready' },
      { name: '寻找关联', desc: '发现主题与文章的连接', category: 'discover', command: '/关联', state: 'ready' },
      { name: '阅读问答', desc: '基于已引用文章回答问题', category: 'ai', command: '/问答', state: 'ready' },
    ];
  }
  return json(request, success({ items }));
}
