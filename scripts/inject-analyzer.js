'use strict';
const fs = require('node:fs');
const path = require('node:path');
const { execFileSync } = require('node:child_process');

const root = path.resolve(__dirname, '..');
const out = path.join(root, 'dist');
const assets = path.join(out, 'assets');
const peanutDist = path.join(root, 'dist-peanut');
const coversSrc = path.join(root, 'src', 'assets', 'covers');
const coversOut = path.join(assets, 'covers');

fs.mkdirSync(assets, { recursive: true });

// 1. Copy covers into dist/assets/covers (preserves existing covers and adds new editorial ones)
if (fs.existsSync(coversSrc)) {
  fs.mkdirSync(coversOut, { recursive: true });
  for (const file of fs.readdirSync(coversSrc)) {
    if (/\.(png|jpe?g|webp|avif)$/i.test(file)) {
      fs.copyFileSync(path.join(coversSrc, file), path.join(coversOut, file));
    }
  }
}

// 2. Build the Peanut (花生) React + Vite SPA into dist-peanut/ without touching dist/admin or dist/blog
const viteBin = path.join(root, 'node_modules', 'vite', 'bin', 'vite.js');
execFileSync(process.execPath, [viteBin, 'build', '--config', 'vite.peanut.config.mjs'], {
  cwd: root,
  stdio: 'inherit',
});

// 3. Remove previous hashed peanut-* bundles from dist/assets/ to keep output clean
if (fs.existsSync(assets)) {
  for (const file of fs.readdirSync(assets)) {
    if (/^peanut-.*\.(js|css|map)$/i.test(file)) {
      fs.rmSync(path.join(assets, file), { force: true });
    }
  }
}

// 4. Copy built assets into dist/assets/
const peanutAssets = path.join(peanutDist, 'assets');
if (fs.existsSync(peanutAssets)) {
  for (const file of fs.readdirSync(peanutAssets)) {
    const srcFile = path.join(peanutAssets, file);
    if (fs.statSync(srcFile).isFile()) {
      fs.copyFileSync(srcFile, path.join(assets, file));
    }
  }
}

// 5. Copy peanut.html -> dist/index.html
const htmlCandidates = [
  path.join(peanutDist, 'peanut.html'),
  path.join(peanutDist, 'index.html'),
];
const builtHtmlPath = htmlCandidates.find(p => fs.existsSync(p));
if (!builtHtmlPath) {
  throw new Error('Vite build did not produce peanut.html or index.html in dist-peanut/');
}
fs.copyFileSync(builtHtmlPath, path.join(out, 'index.html'));

// 6. Keep lightweight redirects for legacy /analyze/ and /report/ routes
const makeRedirectHtml = (title, targetHash) => `<!doctype html>
<html lang="zh-CN">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <meta http-equiv="refresh" content="0;url=/${targetHash}">
  <title>${title} · 花生</title>
</head>
<body style="font-family:system-ui,-apple-system,sans-serif;padding:40px 20px;text-align:center;color:#303030;">
  <p>正在跳转到花生…</p>
  <p><a href="/${targetHash}" style="color:#F52F4F;">若未自动跳转，请点击这里</a></p>
  <script>location.replace('/${targetHash}');</script>
</body>
</html>
`;

fs.mkdirSync(path.join(out, 'analyze'), { recursive: true });
fs.writeFileSync(path.join(out, 'analyze', 'index.html'), makeRedirectHtml('事件分析', '#/analyze'), 'utf8');
fs.mkdirSync(path.join(out, 'report'), { recursive: true });
fs.writeFileSync(path.join(out, 'report', 'index.html'), makeRedirectHtml('事件报告', '#/'), 'utf8');

console.log('Built Peanut (花生) React SPA into dist/index.html (preserving /admin/, /blog/, /editor/)');
