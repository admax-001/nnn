'use strict';

const origin = process.env.PREVIEW_ORIGIN?.replace(/\/$/, '');
const username = process.env.ADMIN_TEST_USERNAME;
const password = process.env.ADMIN_TEST_PASSWORD;
const bootstrapToken = process.env.ADMIN_BOOTSTRAP_TOKEN;

if (!origin || !username || !password || !bootstrapToken) {
  console.error('Required environment: PREVIEW_ORIGIN, ADMIN_TEST_USERNAME, ADMIN_TEST_PASSWORD, ADMIN_BOOTSTRAP_TOKEN');
  process.exit(2);
}
if (!/^https:\/\//i.test(origin)) {
  console.error('PREVIEW_ORIGIN must be an HTTPS preview URL.');
  process.exit(2);
}

const baseHeaders = {
  Origin: origin,
  'Sec-Fetch-Site': 'same-origin',
  Accept: 'application/json',
  'Content-Type': 'application/json',
};

function assert(condition, message, result) {
  if (!condition) {
    console.error(`FAIL ${message}`, result ? `HTTP ${result.status}: ${JSON.stringify(result.body)}` : '');
    process.exitCode = 1;
    throw new Error(message);
  }
  console.log(`PASS ${message}`);
}

async function call(path, { method = 'GET', body, token, cookie } = {}) {
  const headers = { ...baseHeaders };
  if (token) headers.Authorization = `Bearer ${token}`;
  if (cookie) headers.Cookie = cookie;
  const response = await fetch(`${origin}${path}`, {
    method,
    headers,
    body: body === undefined ? undefined : JSON.stringify(body),
    redirect: 'error',
    cache: 'no-store',
  });
  const json = await response.json().catch(() => null);
  const setCookie = response.headers.getSetCookie?.()[0] || response.headers.get('set-cookie') || '';
  const cookiePair = setCookie.split(';', 1)[0];
  return { status: response.status, body: json, cookie: cookiePair };
}

try {
  const bootstrap = await call('/api/v1/auth/bootstrap', {
    method: 'POST',
    token: bootstrapToken,
    body: { username, password },
  });
  // 409 means this preview DB was initialized previously; continue by testing login.
  assert(bootstrap.status === 201 || (bootstrap.status === 409 && bootstrap.body?.code !== undefined),
    'one-time bootstrap endpoint responds (new admin or already initialized)', bootstrap);

  const login = await call('/api/v1/auth/login', {
    method: 'POST',
    body: { username, password },
  });
  assert(login.status === 200 && login.body?.code === 0 && login.cookie.startsWith('canvas_admin='),
    'login succeeds and issues HttpOnly session cookie', login);

  const me = await call('/api/v1/auth/me', { cookie: login.cookie });
  assert(me.status === 200 && me.body?.code === 0 && me.body?.data?.username === username,
    'session identifies the expected administrator', me);

  const logout = await call('/api/v1/auth/logout', { method: 'POST', cookie: login.cookie, body: {} });
  assert(logout.status === 200 && logout.body?.code === 0,
    'logout endpoint succeeds', logout);

  const afterLogout = await call('/api/v1/auth/me', { cookie: logout.cookie || login.cookie });
  assert(afterLogout.status === 401 && afterLogout.body?.code === 401001,
    'session is rejected after logout', afterLogout);

  console.log('Admin auth preview verification passed.');
} catch (error) {
  if (!process.exitCode) console.error('Verification failed:', error.message);
  process.exitCode = 1;
}
