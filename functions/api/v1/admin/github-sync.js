'use strict';

import { ERROR_CODES, success } from '../_contract.js';
import { error, getAdminSession, json, methodNotAllowed, parseJson, requireDb, sameOrigin, serverError } from '../auth/_auth.js';

const REPO_PART = /^[A-Za-z0-9_.-]{1,100}$/;
const SLUG_PART = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

function toBase64(str) {
  const bytes = new TextEncoder().encode(str);
  let binary = '';
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary);
}

function buildFrontMatter(post) {
  let tags = [];
  try { tags = JSON.parse(post.tags || '[]'); } catch (_) {}
  const date = (post.published_at || post.updated_at || new Date().toISOString()).slice(0, 10);
  const lines = [
    '---',
    `title: ${String(post.title || '').replace(/[\r\n]/g, ' ')}`,
    `date: ${date}`,
    `tags: [${tags.map(t => String(t).replace(/[\r\n,\[\]]/g, '')).join(', ')}]`,
    `summary: ${String(post.summary || '').replace(/[\r\n]/g, ' ')}`,
    '---',
    '',
    String(post.content_md || ''),
  ];
  return lines.join('\n');
}

export async function onRequest({ request, env }) {
  if (!sameOrigin(request)) return error(ERROR_CODES.FORBIDDEN, '只允许本站同源请求。', 403);
  const user = await getAdminSession(request, env);
  if (!user) return error(ERROR_CODES.UNAUTHORIZED, '请先登录管理员账号。', 401);

  const owner = typeof env?.GITHUB_OWNER === 'string' ? env.GITHUB_OWNER.trim() : '';
  const repo = typeof env?.GITHUB_REPO === 'string' ? env.GITHUB_REPO.trim() : '';
  const branch = typeof env?.GITHUB_BRANCH === 'string' && env.GITHUB_BRANCH.trim() ? env.GITHUB_BRANCH.trim() : 'main';
  const token = typeof env?.GITHUB_TOKEN === 'string' ? env.GITHUB_TOKEN.trim() : '';
  const hasDeployHook = Boolean(typeof env?.CLOUDFLARE_PAGES_DEPLOY_HOOK === 'string' && env.CLOUDFLARE_PAGES_DEPLOY_HOOK.trim());
  const configured = Boolean(token && owner && repo && REPO_PART.test(owner) && REPO_PART.test(repo));

  if (request.method === 'GET') {
    return json(success({
      configured,
      owner: configured ? owner : '',
      repo: configured ? repo : '',
      branch,
      hasDeployHook,
      missing: [
        !token && 'GITHUB_TOKEN',
        !owner && 'GITHUB_OWNER',
        !repo && 'GITHUB_REPO',
      ].filter(Boolean),
    }));
  }

  if (request.method !== 'POST') return methodNotAllowed('GET, POST');
  if (!configured) {
    return error(ERROR_CODES.SERVER_ERROR, '尚未配置 GITHUB_TOKEN、GITHUB_OWNER 或 GITHUB_REPO，无法提交到仓库。', 503);
  }

  let body;
  try { body = await parseJson(request); } catch (_) {
    return error(ERROR_CODES.VALIDATION, '请求 JSON 无效。', 400);
  }

  const slug = typeof body?.slug === 'string' ? body.slug.trim() : '';
  const commitMessage = typeof body?.message === 'string' && body.message.trim()
    ? body.message.trim().slice(0, 120)
    : `chore(content): update ${slug || 'site'}`;
  const triggerDeploy = body?.triggerDeploy === true;

  if (!SLUG_PART.test(slug)) {
    return error(ERROR_CODES.VALIDATION, '请选择一篇有效文章后再提交。', 422);
  }

  try {
    const db = requireDb(env);
    const post = await db.prepare('SELECT slug, title, summary, content_md, tags, published_at, updated_at FROM posts WHERE slug = ? LIMIT 1').bind(slug).first();
    if (!post) return error(ERROR_CODES.NOT_FOUND, '文章不存在。', 404);

    const filePath = `content/posts/${post.slug}.md`;
    const apiBase = `https://api.github.com/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/contents/${filePath.split('/').map(encodeURIComponent).join('/')}`;
    const ghHeaders = {
      Authorization: `Bearer ${token}`,
      Accept: 'application/vnd.github+json',
      'User-Agent': 'nnn-canvas-admin',
      'Content-Type': 'application/json',
    };

    let sha;
    const existingRes = await fetch(`${apiBase}?ref=${encodeURIComponent(branch)}`, { headers: ghHeaders });
    if (existingRes.ok) {
      const existingJson = await existingRes.json();
      sha = existingJson?.sha;
    }

    const putRes = await fetch(apiBase, {
      method: 'PUT',
      headers: ghHeaders,
      body: JSON.stringify({
        message: commitMessage,
        content: toBase64(buildFrontMatter(post)),
        branch,
        ...(sha ? { sha } : {}),
      }),
    });

    if (!putRes.ok) {
      return error(ERROR_CODES.SERVER_ERROR, `GitHub API 返回状态 ${putRes.status}，请检查 Token 权限与仓库配置。`, 502);
    }

    const putJson = await putRes.json();
    let deployTriggered = false;
    if (triggerDeploy && hasDeployHook) {
      try {
        const hookRes = await fetch(env.CLOUDFLARE_PAGES_DEPLOY_HOOK.trim(), { method: 'POST', signal: AbortSignal.timeout(10000) });
        deployTriggered = hookRes.ok;
      } catch (_) {
        deployTriggered = false;
      }
    }

    return json(success({
      filePath,
      branch,
      commitSha: putJson?.commit?.sha || '',
      commitUrl: putJson?.commit?.html_url || '',
      deployTriggered,
      committedAt: new Date().toISOString(),
    }));
  } catch (_) {
    return serverError();
  }
}
