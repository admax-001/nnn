#!/usr/bin/env node
'use strict';

const fs = require('node:fs');
const path = require('node:path');
const ROOT = path.resolve(__dirname, '..');
const POSTS = path.join(ROOT, 'content', 'posts');
const OUT = path.join(ROOT, 'dist');

function escapeHtml(value = '') {
  return String(value).replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[ch]);
}
function slugify(value) {
  return value.toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'post';
}
function parsePost(file) {
  const raw = fs.readFileSync(path.join(POSTS, file), 'utf8').replace(/\r/g, '');
  const match = raw.match(/^---\n([\s\S]*?)\n---\n?([\s\S]*)$/);
  if (!match) throw new Error(`${file}: expected front matter between --- lines`);
  const meta = {};
  for (const line of match[1].split('\n')) {
    const pair = line.match(/^([\w-]+):\s*(.*)$/);
    if (pair) meta[pair[1]] = pair[2].trim();
  }
  const tags = (meta.tags || '[]').replace(/^\[|\]$/g, '').split(',').map(s => s.trim().replace(/^['"]|['"]$/g, '')).filter(Boolean);
  const title = meta.title || path.basename(file, '.md');
  const body = match[2].trim();
  const id = slugify(meta.slug || title);
  const cjkCount = (body.match(/[\u4e00-\u9fff]/g) || []).length;
  const wordCount = body.replace(/[\u4e00-\u9fff]/g, ' ').split(/\s+/).filter(Boolean).length;
  const minutes = Math.max(1, Math.ceil((cjkCount / 320) + (wordCount / 220)));
  return { id, title, date: meta.date || '2026-01-01', summary: meta.summary || '', tags, body, minutes, url: `/blog/${id}/` };
}
function inlineMarkdown(text) {
  return escapeHtml(text)
    .replace(/`([^`]+)`/g, '<code>$1</code>')
    .replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')
    .replace(/\*([^*]+)\*/g, '<em>$1</em>')
    .replace(/\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)/g, '<a href="$2" rel="noopener noreferrer">$1</a>');
}
function markdown(source) {
  const blocks = source.split(/\n\s*\n/);
  return blocks.map(block => {
    const text = block.trim();
    if (!text) return '';
    const heading = text.match(/^(#{1,3})\s+(.+)$/);
    if (heading) return `<h${heading[1].length}>${inlineMarkdown(heading[2])}</h${heading[1].length}>`;
    if (/^[-*]\s/m.test(text)) return `<ul>${text.split('\n').map(line => line.match(/^[-*]\s+(.+)/)).filter(Boolean).map(m => `<li>${inlineMarkdown(m[1])}</li>`).join('')}</ul>`;
    if (/^>\s?/.test(text)) return `<blockquote>${inlineMarkdown(text.replace(/^>\s?/gm, ''))}</blockquote>`;
    return `<p>${inlineMarkdown(text).replace(/\n/g, '<br>')}</p>`;
  }).join('\n');
}
function shell(title, description, body, page = '') {
  return `<!doctype html>
<html lang="zh-CN"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="theme-color" content="#ffffff"><meta name="description" content="${escapeHtml(description)}"><title>${escapeHtml(title)} · 画布</title><link rel="stylesheet" href="/assets/site.css"><script defer src="/assets/app.js"></script></head><body class="${page}">${body}</body></html>`;
}
function articlePage(post) {
  const tags = post.tags.map(tag => `<a class="tag" href="/#tag=${encodeURIComponent(tag)}">${escapeHtml(tag)}</a>`).join(' ');
  const body = `<header class="article-top"><a class="brand" href="/admin/canvas/" aria-label="画布首页"><span class="brand-mark">画</span><span>画布<span class="brand-dot">.</span></span></a><a class="back-link" href="/admin/canvas/">← 返回画布</a></header><main class="article-main"><div class="article-meta">${escapeHtml(post.date)} <span>·</span> ${post.minutes} 分钟阅读</div><h1>${escapeHtml(post.title)}</h1><p class="article-deck">${escapeHtml(post.summary)}</p><div class="article-tags">${tags}</div><article class="prose">${markdown(post.body)}</article><a class="back-to-canvas" href="/admin/canvas/">在画布中继续探索 <span>↗</span></a></main><footer class="article-footer">画布 — 让想法彼此连接。</footer>`;
  return shell(post.title, post.summary, body, 'article-page');
}
function homePage(posts) {
  const nodes = [];
  const edges = [];
  const tagList = [...new Set(posts.flatMap(p => p.tags))];
  tagList.forEach((tag, index) => {
    const related = posts.filter(p => p.tags.includes(tag));
    nodes.push({ id: `tag:${tag}`, type: 'tag', label: tag, count: related.length, x: 70 + index * 205, y: 42 });
    related.forEach(post => edges.push({ from: `tag:${tag}`, to: `post:${post.id}` }));
  });
  posts.forEach((post, index) => nodes.push({ id: `post:${post.id}`, type: 'post', title: post.title, summary: post.summary, tags: post.tags, date: post.date, minutes: post.minutes, url: post.url, x: 80 + (index % 3) * 370, y: 235 + Math.floor(index / 3) * 250 }));
  const postCards = posts.map(p => `<article class="post-list-card"><a class="list-title" href="${p.url}">${escapeHtml(p.title)}</a><p>${escapeHtml(p.summary)}</p><div class="list-meta"><time>${escapeHtml(p.date)}</time><span>${p.minutes} 分钟</span>${p.tags.map(t => `<a class="tag" href="/#tag=${encodeURIComponent(t)}">${escapeHtml(t)}</a>`).join('')}</div></article>`).join('');
  const body = `<header class="topbar"><a class="brand" href="/admin/canvas/" aria-label="画布首页"><span class="brand-mark">画</span><span>画布<span class="brand-dot">.</span></span></a><div class="top-actions"><span class="top-note">一张画布，慢慢读</span><button class="icon-button menu-trigger" data-action="menu" aria-label="打开导航">☰</button></div></header>
  <main class="workspace"><section class="intro"><div class="eyebrow"><span class="live-dot"></span> 个人阅读空间</div><h1>让想法，<span class="gradient-word">彼此连接。</span></h1><p>从一篇文章开始，沿着好奇心继续探索。</p></section>
  <section class="canvas-section" aria-label="文章关系画布"><div class="canvas-heading"><div><span class="section-kicker">探索</span><h2>阅读画布</h2></div><div class="canvas-heading-actions"><button class="text-button" data-action="fit">适配画布 ↗</button><button class="icon-button small" data-action="outline" aria-label="文章大纲">☷</button></div></div>
  <div class="canvas-frame"><div class="canvas-viewport" id="canvas" tabindex="0" aria-label="可拖动和缩放的文章画布"><svg class="edge-layer" id="edges" aria-hidden="true"></svg><div class="world" id="world"></div><div class="empty-state" id="empty-state" hidden><div class="empty-orbit">✳</div><h2>点一下，放上第一张卡片</h2><p>从一篇文章开始，沿着好奇心继续探索。</p><div class="empty-actions"><button data-command="/最新">◷<span>读最新</span></button><button data-command="/路径">⌘<span>按主题逛</span></button><button data-action="search">⌕<span>搜索文章</span></button><button data-action="all">▤<span>看全部</span></button></div><small>拖动画布 · 滚轮缩放</small></div></div>
  <div class="canvas-tools" aria-label="画布工具"><button class="tool-primary" data-action="new" aria-label="新建探索">＋</button><button data-action="search" aria-label="搜索">⌕</button><button data-action="outline" aria-label="文章大纲">☷</button><button data-action="history" aria-label="阅读流">◷</button><button data-action="comments" aria-label="关于画布">♡</button></div>
  <div class="view-controls"><button data-action="like" aria-label="喜欢">♡</button><button data-action="outline" aria-label="切换列表视图">▤</button><button class="zoom-select" data-action="zoom-menu" id="zoom-label">100%⌄</button><span class="control-divider"></span><button data-action="help" aria-label="帮助">?</button></div>
  <div class="canvas-caption"><span><i class="legend-dot"></i>文章 <i class="legend-line"></i>主题关联</span><span id="node-count">${posts.length} 篇文章 · ${tagList.length} 个主题</span></div></div></section>
  <section class="prompt-area"><div class="prompt-card"><label class="sr-only" for="prompt-input">阅读主题</label><textarea id="prompt-input" rows="2" placeholder="描述你想探索的阅读主题，或输入 / 使用技能…"></textarea><div class="prompt-bottom"><div class="prompt-tools"><button data-action="skills" aria-label="打开阅读技能">⊞</button><button data-action="attach" aria-label="引用文章">＠</button><span class="prompt-hint"><kbd>/</kbd> 技能 <kbd>@</kbd> 引用</span></div><div class="prompt-controls"><button class="mode-pill" id="mode-button" data-action="mode">问答⌄</button><button class="send-button" data-action="send" aria-label="开始探索">↑</button></div></div></div><div class="capability-row"><span class="capability-label">试试</span><button class="capability" data-command="/搜索 ">⌕ 搜索</button><button class="capability" data-command="/摘要 ">✳ 摘要</button><button class="capability" data-command="/关联 ">⌁ 关联</button><button class="capability" data-command="/路径 ">↗ 路径</button></div></section>
  <section class="all-posts" id="all-posts"><div class="list-heading"><div><span class="section-kicker">文章归档</span><h2>所有文章 <span>${posts.length}</span></h2></div><label class="search-box"><span>⌕</span><input id="list-search" type="search" placeholder="搜索文章…" aria-label="搜索文章"></label></div><div class="tag-filters" id="tag-filters"><button class="filter-chip active" data-tag="all">全部</button>${tagList.map(t => `<button class="filter-chip" data-tag="${escapeHtml(t)}">${escapeHtml(t)}</button>`).join('')}</div><div class="post-list" id="post-list">${postCards}</div></section>
  </main><footer class="site-footer"><a class="brand" href="/admin/canvas/"><span class="brand-mark">画</span><span>画布<span class="brand-dot">.</span></span></a><span>安静阅读，自由连接。</span><button class="text-button" data-action="help">关于这个空间</button></footer>
  <div class="overlay" id="overlay" hidden></div><aside class="side-drawer" id="drawer" aria-label="导航菜单" aria-hidden="true"><div class="drawer-head"><a class="brand" href="/admin/canvas/"><span class="brand-mark">画</span><span>画布<span class="brand-dot">.</span></span></a><button class="icon-button" data-action="close-drawer" aria-label="关闭">×</button></div><div class="drawer-nav"><button data-action="new"><span>＋</span> 新建探索</button><a href="#all-posts" data-action="close-drawer"><span>▤</span> 所有文章</a><button data-action="skills"><span>✳</span> 阅读技能</button><button data-action="history"><span>◷</span> 阅读流</button></div><div class="drawer-label">主题</div><div class="drawer-tags">${tagList.map(t => `<button data-tag-go="${escapeHtml(t)}">${escapeHtml(t)}<span>${posts.filter(p => p.tags.includes(t)).length}</span></button>`).join('')}</div><div class="drawer-spacer"></div><div class="profile-card"><div class="profile-avatar">画</div><div><strong>你的阅读空间</strong><small>所有进度仅保存在本机</small></div></div><div class="drawer-bottom"><span class="live-dot"></span> 本地模式 · 无需登录</div></aside>
  <div class="panel-backdrop" id="panel-backdrop" hidden></div><section class="skills-panel" id="skills-panel" aria-label="阅读技能" aria-hidden="true"><div class="panel-grabber"></div><div class="panel-head"><div><span class="section-kicker">阅读工具</span><h2>阅读技能</h2></div><button class="icon-button" data-action="close-panel" aria-label="关闭">×</button></div><p class="panel-description">轻轻选择一个方向，让下一步探索更清晰。</p><div class="skill-tabs"><button class="active" data-category="全部">全部</button><button data-category="探索">探索</button><button data-category="理解">理解</button><button data-category="连接">连接</button></div><div class="skill-grid"><button class="skill-card" data-command="/搜索 "><span class="skill-icon blue">⌕</span><strong>搜索文章</strong><small>在画布中找到相关主题</small><em>探索</em></button><button class="skill-card" data-command="/摘要 "><span class="skill-icon violet">✳</span><strong>提炼摘要</strong><small>快速回顾文章核心想法</small><em>理解</em></button><button class="skill-card" data-command="/关联 "><span class="skill-icon mint">⌁</span><strong>发现关联</strong><small>看看哪些文章彼此呼应</small><em>连接</em></button><button class="skill-card" data-command="/路径 "><span class="skill-icon amber">↗</span><strong>阅读路径</strong><small>从入门到深入循序探索</small><em>探索</em></button></div></section>
  <section class="detail-panel" id="detail-panel" aria-label="文章详情" aria-hidden="true"><button class="detail-close" data-action="close-detail" aria-label="关闭文章详情">×</button><div class="detail-content" id="detail-content"></div></section><div class="toast" id="toast" role="status" aria-live="polite"></div>
  <div class="onboarding" id="onboarding" hidden><div class="onboard-art"><span class="art-card art-one">✳<i></i></span><span class="art-card art-two">⌁<i></i></span><span class="art-card art-three">↗<i></i></span></div><button class="onboard-close" data-action="dismiss-onboarding" aria-label="关闭引导">×</button><span class="section-kicker">欢迎来到画布</span><h2>好奇心，<br>就是最好的路线。</h2><p>拖动画布，点开文章，沿着主题之间的连接继续阅读。你的阅读进度只保存在这台设备上。</p><div class="onboard-pagination"><i class="current"></i><i></i><i></i><i></i><i></i><span>1 / 5</span></div><button class="onboard-cta" data-action="dismiss-onboarding">开始探索 <span>→</span></button></div>
  <script type="application/json" id="canvas-data">${JSON.stringify({ nodes, edges, posts }).replace(/</g, '\\u003c')}</script>`;
  return shell('阅读画布', '在一张安静的画布上探索文章、主题与彼此之间的连接。', body, 'home-page');
}

fs.rmSync(OUT, { recursive: true, force: true });
fs.mkdirSync(path.join(OUT, 'assets'), { recursive: true });
fs.mkdirSync(path.join(OUT, 'blog'), { recursive: true });
fs.mkdirSync(path.join(OUT, 'admin', 'canvas'), { recursive: true });
const files = fs.readdirSync(POSTS).filter(name => name.endsWith('.md')).sort();
const posts = files.map(parsePost).sort((a, b) => b.date.localeCompare(a.date));
if (!posts.length) console.warn('No Markdown posts found; building an empty canvas.');
fs.copyFileSync(path.join(ROOT, 'src', 'site.css'), path.join(OUT, 'assets', 'site.css'));
fs.copyFileSync(path.join(ROOT, 'src', 'app.js'), path.join(OUT, 'assets', 'app.js'));
fs.copyFileSync(path.join(ROOT, '_headers'), path.join(OUT, '_headers'));
fs.writeFileSync(path.join(OUT, 'admin', 'canvas', 'index.html'), homePage(posts));
for (const post of posts) {
  const dir = path.join(OUT, 'blog', post.id);
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(path.join(dir, 'index.html'), articlePage(post));
}
console.log(`Built ${posts.length} articles and admin canvas into dist/admin/canvas/`);
