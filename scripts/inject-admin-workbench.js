'use strict';
const fs = require('node:fs');
const path = require('node:path');

const root = path.resolve(__dirname, '..');
const out = path.join(root, 'dist');
const assets = path.join(out, 'assets');
const adminDir = path.join(out, 'admin');
const wbDir = path.join(adminDir, 'workbench');

fs.mkdirSync(assets, { recursive: true });
fs.mkdirSync(adminDir, { recursive: true });
fs.mkdirSync(wbDir, { recursive: true });

fs.copyFileSync(path.join(root, 'src', 'admin-workbench.css'), path.join(assets, 'admin-workbench.css'));
fs.copyFileSync(path.join(root, 'src', 'admin-workbench.js'), path.join(assets, 'admin-workbench.js'));
fs.copyFileSync(path.join(root, 'src', 'admin-auth.css'), path.join(assets, 'admin-auth.css'));
fs.copyFileSync(path.join(root, 'src', 'admin-auth.js'), path.join(assets, 'admin-auth.js'));
fs.copyFileSync(path.join(root, 'src', 'markdown-renderer.js'), path.join(assets, 'markdown-renderer.js'));
fs.copyFileSync(path.join(root, 'src', 'markdown-content.css'), path.join(assets, 'markdown-content.css'));
if (fs.existsSync(path.join(root, 'src', 'editor-media.js'))) {
  fs.copyFileSync(path.join(root, 'src', 'editor-media.js'), path.join(assets, 'editor-media.js'));
}

// Keep standalone /editor/ wired with markdown renderer & media helper (previously handled by inject-admin-resources.js).
const editorPage = path.join(out, 'editor', 'index.html');
if (fs.existsSync(editorPage)) {
  let editorHtml = fs.readFileSync(editorPage, 'utf8');
  const rendererScript = '<script defer src="/assets/markdown-renderer.js"></script>';
  const mediaScript = '<script defer src="/assets/editor-media.js"></script>';
  if (!editorHtml.includes('markdown-renderer.js')) {
    editorHtml = editorHtml.replace('</head>', `${rendererScript}</head>`);
  }
  if (fs.existsSync(path.join(assets, 'editor-media.js')) && !editorHtml.includes('editor-media.js')) {
    editorHtml = editorHtml.replace('</body>', `${mediaScript}</body>`);
  }
  fs.writeFileSync(editorPage, editorHtml);
}

const workbenchHtml = `<!doctype html>
<html lang="zh-CN">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <meta name="robots" content="noindex,nofollow">
  <meta name="theme-color" content="#F7F5F0">
  <title>溯源管理后台 · 数据概览与阅读画布</title>
  <link rel="stylesheet" href="/assets/markdown-content.css">
  <link rel="stylesheet" href="/assets/admin-auth.css">
  <link rel="stylesheet" href="/assets/admin-workbench.css">
  <script src="/assets/markdown-renderer.js" defer></script>
  <script src="/assets/admin-auth.js" defer></script>
  <script src="/assets/admin-workbench.js" defer></script>
</head>
<body class="admin-page admin-workbench-page">
  <div id="wb-root" class="wb-shell mobile-view-list"></div>
</body>
</html>`;

// Serve the new workbench directly at /admin/ (replacing the archived legacy dashboard).
fs.writeFileSync(path.join(adminDir, 'index.html'), workbenchHtml);
// Keep /admin/workbench/ working cleanly as an alias to the same workbench.
fs.writeFileSync(path.join(wbDir, 'index.html'), workbenchHtml);

console.log('Built new admin workbench at dist/admin/ (and alias dist/admin/workbench/)');
