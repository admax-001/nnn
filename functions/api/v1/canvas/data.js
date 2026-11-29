import { success, failure, ERROR_CODES } from './_contract.js';

function json(request, body, init = {}) {
  const origin = request.headers.get('Origin') || '';
  const allowed = new Set([
    'https://n.wyzshy.dpdns.org',
    'https://n.pages.dev',
  ]);
  const cors = allowed.has(origin)
    ? { 'Access-Control-Allow-Origin': origin, 'Vary': 'Origin' }
    : { 'Access-Control-Allow-Origin': 'null', 'Vary': 'Origin' };
  return new Response(JSON.stringify(body), {
    ...init,
    headers: {
      'content-type': 'application/json; charset=utf-8',
      'cache-control': init.method === 'GET' ? 'public, max-age=60' : 'no-store',
      ...cors,
      ...init.headers,
    },
  });
}

export async function onRequest({ request, env }) {
  if (request.method === 'OPTIONS') {
    const origin = request.headers.get('Origin') || '';
    const allowed = origin === 'https://n.wyzshy.dpdns.org' || origin === 'https://n.pages.dev';
    if (!allowed) return json(request, failure(ERROR_CODES.FORBIDDEN, 'Origin not allowed'), { status: 403 });
    return new Response(null, {
      status: 204,
      headers: {
        'Access-Control-Allow-Origin': origin,
        'Access-Control-Allow-Methods': 'GET,POST,PUT,PATCH,DELETE,OPTIONS',
        'Access-Control-Allow-Headers': 'Content-Type,Authorization,Idempotency-Key',
        'Access-Control-Max-Age': '86400',
        'Vary': 'Origin',
      },
    });
  }
  if (request.method !== 'GET') return json(request, failure(ERROR_CODES.NOT_FOUND, 'Method not supported'), { status: 404 });

  try {
    const url = new URL(request.url);
    const page = Math.max(1, Number(url.searchParams.get('page') || 1));
    const pageSize = Math.min(100, Math.max(1, Number(url.searchParams.get('page_size') || 20)));

    const data = {
      nodes: [],
      edges: [],
    };
    if (env?.SITE_CANVAS_DATA) {
      try {
        const configured = JSON.parse(env.SITE_CANVAS_DATA);
        if (Array.isArray(configured.nodes) && Array.isArray(configured.edges)) Object.assign(data, configured);
      } catch (_) {}
    }

    return json(request, success({
      items: data.nodes,
      total: data.nodes.length,
      page,
      pageSize,
      edges: data.edges,
    }));
  } catch (_) {
    return json(request, failure(ERROR_CODES.SERVER_ERROR, 'Internal server error'), { status: 500 });
  }
}
