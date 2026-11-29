'use strict';
const fs = require('node:fs');
const path = require('node:path');
const root = path.resolve(__dirname, '..');
const out = path.join(root, 'dist');
const pages = path.join(out, 'blog');
fs.copyFileSync(path.join(root, 'src', 'dynamic-post.js'), path.join(out, 'assets', 'dynamic-post.js'));
if (!fs.existsSync(pages)) return;
function visit(dir) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const file = path.join(dir, entry.name);
    if (entry.isDirectory()) visit(file);
    else if (entry.name === 'index.html') {
      let html = fs.readFileSync(file, 'utf8');
      const match = html.match(/<script type="application\/json" id="post-slug">([\s\S]*?)<\/script>/);
      if (match) html = html.replace('</body>', `<script type="application/json" id="dynamic-post">${match[1]}</script><script src="/assets/dynamic-post.js" defer></script></body>`);
      fs.writeFileSync(file, html);
    }
  }
}
visit(pages);
