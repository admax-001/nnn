'use strict';
const fs = require('node:fs');
const path = require('node:path');
const root = path.resolve(__dirname, '..');
const out = path.join(root, 'dist');

fs.copyFileSync(path.join(root, 'src', 'markdown-content.css'), path.join(out, 'assets', 'markdown-content.css'));
const index = path.join(out, 'index.html');
if (fs.existsSync(index)) {
  let html = fs.readFileSync(index, 'utf8');
  const link = '<link rel="stylesheet" href="/assets/markdown-content.css">';
  if (!html.includes(link)) html = html.replace('</head>', `${link}</head>`);
  fs.writeFileSync(index, html);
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
