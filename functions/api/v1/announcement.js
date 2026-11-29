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
      ...init.headers,
    },
  });
}

export async function onRequest({ request }) {
  if (request.method !== 'GET') return json(request, failure(ERROR_CODES.NOT_FOUND, 'Method not supported'), { status: 405 });
  return json(request, success({ id: 'default-announcement', text: '欢迎来到 Canvas 阅读画布。', enabled: true }));
}
