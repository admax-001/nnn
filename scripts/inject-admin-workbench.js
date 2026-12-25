'use strict';
const fs = require('node:fs');
const path = require('node:path');
const { execFileSync } = require('node:child_process');

const root = path.resolve(__dirname, '..');
const out = path.join(root, 'dist');
const distAdmin = path.join(root, 'dist-admin');
const assets = path.join(out, 'assets');
const adminDir = path.join(out, 'admin');
const wbDir = path.join(adminDir, 'workbench');

fs.mkdirSync(assets, { recursive: true });
fs.mkdirSync(adminDir, { recursive: true });
fs.mkdirSync(wbDir, { recursive: true });

// Keep legacy editor & canvas helpers intact for /editor/ and /admin/canvas/
for (const file of ['markdown-renderer.js', 'markdown-content.css', 'editor-media.js']) {
  const src = path.join(root, 'src', file);
  if (fs.existsSync(src)) {
    fs.copyFileSync(src, path.join(assets, file));
  }
}

const editorPage = path.join(out, 'editor', 'index.html');
if (fs.existsSync(editorPage)) {
  let editorHtml = fs.readFileSync(editorPage, 'utf8');
  if (!editorHtml.includes('markdown-renderer.js')) {
    editorHtml = editorHtml.replace('</head>', '<script defer src="/assets/markdown-renderer.js"></script></head>');
  }
  if (fs.existsSync(path.join(assets, 'editor-media.js')) && !editorHtml.includes('editor-media.js')) {
    editorHtml = editorHtml.replace('</body>', '<script defer src="/assets/editor-media.js"></script></body>');
  }
  fs.writeFileSync(editorPage, editorHtml);
}

// Build the new React + Tailwind three-pane Peanut Admin Workbench
const viteBin = path.join(root, 'node_modules', 'vite', 'bin', 'vite.js');
execFileSync(process.execPath, [viteBin, 'build', '--config', path.join(root, 'vite.admin.config.mjs')], {
  cwd: root,
  stdio: 'inherit',
});

// Remove stale admin-app hashed assets before copying the fresh bundle
for (const name of fs.readdirSync(assets)) {
  if (name.startsWith('admin-app-')) {
    fs.rmSync(path.join(assets, name), { force: true });
  }
}

const builtAssetsDir = path.join(distAdmin, 'assets');
if (fs.existsSync(builtAssetsDir)) {
  for (const name of fs.readdirSync(builtAssetsDir)) {
    const srcPath = path.join(builtAssetsDir, name);
    if (name.startsWith('admin-app-') && fs.statSync(srcPath).isFile()) {
      fs.copyFileSync(srcPath, path.join(assets, name));
    }
  }
}

const builtHtmlPath = fs.existsSync(path.join(distAdmin, 'admin.html'))
  ? path.join(distAdmin, 'admin.html')
  : path.join(distAdmin, 'index.html');

if (!fs.existsSync(builtHtmlPath)) {
  throw new Error(`Admin workbench build output not found at ${builtHtmlPath}`);
}

const adminHtml = fs.readFileSync(builtHtmlPath, 'utf8');
fs.writeFileSync(path.join(adminDir, 'index.html'), adminHtml);
fs.writeFileSync(path.join(wbDir, 'index.html'), adminHtml);

console.log('Built Peanut three-pane admin workbench at dist/admin/ (and alias dist/admin/workbench/)');
