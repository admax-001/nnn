'use strict';
const fs = require('node:fs');
const path = require('node:path');

const root = path.resolve(__dirname, '..');
const out = path.join(root, 'dist');
const assets = path.join(out, 'assets');

fs.mkdirSync(assets, { recursive: true });
fs.copyFileSync(path.join(root, 'src', 'site-sync.css'), path.join(assets, 'site-sync.css'));
fs.copyFileSync(path.join(root, 'src', 'site-sync.js'), path.join(assets, 'site-sync.js'));
fs.copyFileSync(path.join(root, 'src', 'markdown-renderer.js'), path.join(assets, 'markdown-renderer.js'));
fs.copyFileSync(path.join(root, 'src', 'dynamic-post.js'), path.join(assets, 'dynamic-post.js'));

const syncCssTag = '<link rel="stylesheet" href="/assets/site-sync.css">';
const syncJsTag = '<script defer src="/assets/site-sync.js"></script>';

const indexPath = path.join(out, 'admin', 'canvas', 'index.html');
if (fs.existsSync(indexPath)) {
  let html = fs.readFileSync(indexPath, 'utf8');
  if (!html.includes('/assets/site-sync.css')) html = html.replace('</head>', `${syncCssTag}</head>`);
  if (!html.includes('/assets/site-sync.js')) html = html.replace('</body>', `${syncJsTag}</body>`);
  fs.writeFileSync(indexPath, html);
}

const blogDir = path.join(out, 'blog');
if (fs.existsSync(blogDir)) {
  for (const entry of fs.readdirSync(blogDir, { withFileTypes: true })) {
    if (!entry.isDirectory()) continue;
    const slug = entry.name;
    const file = path.join(blogDir, slug, 'index.html');
    if (!fs.existsSync(file)) continue;
    let html = fs.readFileSync(file, 'utf8');
    if (!html.includes('/assets/site-sync.css')) html = html.replace('</head>', `${syncCssTag}</head>`);
    if (!html.includes('id="dynamic-post"')) {
      const safeJson = JSON.stringify({ slug }).replace(/</g, '\\u003c');
      html = html.replace('</body>', `<script type="application/json" id="dynamic-post">${safeJson}</script></body>`);
    }
    if (!html.includes('/assets/markdown-renderer.js')) {
      html = html.replace('</body>', '<script defer src="/assets/markdown-renderer.js"></script></body>');
    }
    if (!html.includes('/assets/dynamic-post.js')) {
      html = html.replace('</body>', '<script defer src="/assets/dynamic-post.js"></script></body>');
    }
    if (!html.includes('/assets/site-sync.js')) {
      html = html.replace('</body>', `${syncJsTag}</body>`);
    }
    fs.writeFileSync(file, html);
  }
}

console.log('Injected live frontend sync assets into dist/index.html and dist/blog/*');
