#!/usr/bin/env node
'use strict';

const origin = process.env.PREVIEW_ORIGIN?.replace(/\/$/, '');
const username = process.env.ADMIN_TEST_USERNAME;
const password = process.env.ADMIN_TEST_PASSWORD;
if (!origin || !username || !password) throw new Error('Set PREVIEW_ORIGIN, ADMIN_TEST_USERNAME and ADMIN_TEST_PASSWORD.');
const headers = { Origin: origin, 'Sec-Fetch-Site':'same-origin', 'Content-Type':'application/json' };
let cookie = '';
async function request(path, method = 'GET', body) {
  const response = await fetch(origin + path, { method, headers: { ...headers, ...(cookie ? { Cookie:cookie } : {}) }, body: body === undefined ? undefined : JSON.stringify(body), cache:'no-store' });
  const value = await response.json().catch(() => null);
  if (path.endsWith('/login') && response.ok) cookie = (response.headers.getSetCookie?.()[0] || response.headers.get('set-cookie') || '').split(';')[0];
  return { response, value };
}
function check(condition, name) { if (!condition) throw new Error(`FAIL ${name}`); console.log(`PASS ${name}`); }
const login = await request('/api/v1/auth/login','POST',{username,password});
check(login.response.ok && login.value?.code === 0, 'administrator login');
const createdSlug = `contract-${Date.now()}`;
const created = await request('/api/v1/admin/posts','POST',{slug:createdSlug,title:'Contract test post',summary:'API test',content:'Testing content',tags:['ContractTag'],draft:false});
check(created.response.status === 201 && created.value?.data?.slug === createdSlug, 'create post');
const listed = await request('/api/v1/admin/posts?status=all&type=all&page_size=100');
check(listed.value?.data?.items?.some(item => item.slug === createdSlug), 'admin post listing');
const updated = await request(`/api/v1/admin/posts/${createdSlug}`,'PATCH',{title:'Updated contract post',tags:['ContractTag','UpdatedTag']});
check(updated.response.ok && updated.value?.data?.title === 'Updated contract post', 'update post and tags');
const publicCanvas = await request('/api/v1/canvas/data');
check(publicCanvas.value?.data?.nodes?.some(node => node.id === `post:${createdSlug}`), 'D1 changes reach public canvas API');
const read = await request('/api/v1/read','POST',{nodeId:`post:${createdSlug}`});
check(read.response.status === 202 && read.value?.code === 0, 'anonymous read report');
const trashed = await request(`/api/v1/admin/posts/${createdSlug}`,'DELETE');
check(trashed.response.ok, 'soft-delete post');
console.log('CRUD integration checks passed. Test post remains in trash; remove manually in preview if desired.');
