#!/usr/bin/env node
'use strict';

import fs from 'node:fs';
import path from 'node:path';

const root = path.resolve(import.meta.dirname, '..');
const pagesRoot = path.join(root, 'dist');
const postsRoot = path.join(root, 'content', 'posts');
const output = path.join(root, 'dist', 'blog');

function esc(value = '') { return String(value).replace(/[&<>"']/g, char => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char])); }
function md(source) {
  return source.split(/\n\s*\n/).map(block => {
    const text = block.trim(); if (!text) return '';
    const safe = esc(text);
    const heading = safe.match(/^(#{1,3})\s+(.+)$/);
    if (heading) return `<h${heading[1].length}>${heading[2]}</h${heading[1].length}>`;
    if (/^[-*]\s/m.test(text)) return `<ul>${safe.split('\n').map(line => line.match(/^[-*]\s+(.+)/)).filter(Boolean).map(match => `<li>${match[1]}</li>`).join('')}</ul>`;
    return `<p>${safe.replace(/\n/g, '<br>')}</p>`;
  }).join('\n');
}
function postPage(post) {
  const tags = post.tags.map(tag => `<a class="tag" href="/#tag=${encodeURIComponent(tag)}">${esc(tag)}</a>`).join(' ');
  return `<!doctype html><html lang="zh-CN"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><link rel="stylesheet" href="/assets/site.css"><title>${esc(post.title)}</title></head><body class="article-page"><header class="article-top"><a class="brand" href="/">canvas.</a><a href="/">返回阅读画布</a></header><main class="article-body"><span class="section-kicker">${esc(post.date)} · ${post.minutes} 分钟阅读</span><h1>${esc(post.title)}</h1><p>${esc(post.summary)}</p><div class="article-tags">${tags}</div><article>${md(post.body)}</article></main><script type="application/json" id="dynamic-post">${JSON.stringify({slug:post.slug}).replace(/</g,'\\u003c')}</script><script src="/assets/dynamic-post.js" defer></script></body></html>`;
}

if (!fs.existsSync(path.join(pagesRoot, 'index.html'))) throw new Error('Run npm build before injecting database-backed page template.');
fs.mkdirSync(output, { recursive: true });
console.log('Dynamic post template runtime is supplied by the public API; static Markdown pages remain as fallback.');
