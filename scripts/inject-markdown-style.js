'use strict';
const fs = require('node:fs');
const path = require('node:path');
const root = path.resolve(__dirname, '..');
const out = path.join(root, 'dist');

fs.copyFileSync(path.join(root, 'src', 'markdown-content.css'), path.join(out, 'assets', 'markdown-content.css'));
const canvasIndex = path.join(out, 'admin', 'canvas', 'index.html');
if (fs.existsSync(canvasIndex)) {
  let html = fs.readFileSync(canvasIndex, 'utf8');
  const link = '<link rel="stylesheet" href="/assets/markdown-content.css">';
  if (!html.includes(link)) html = html.replace('</head>', `${link}</head>`);
  fs.writeFileSync(canvasIndex, html);
}

function visit(directory) {
  if (!fs.existsSync(directory)) return;
  for (const entry of fs.readdirSync(directory, { withFileTypes: true })) {
    const file = path.join(directory, entry.name);
    if (entry.isDirectory()) visit(file);
    else if (entry.name === 'index.html') {
      let html = fs.readFileSync(file, 'utf8');
      const link = '<link rel="stylesheet" href="/assets/markdown-content.css">';
      if (!html.includes(link)) html = html.replace('</head>', `${link}</head>`);
      fs.writeFileSync(file, html);
    }
  }
}
visit(path.join(out, 'blog'));
