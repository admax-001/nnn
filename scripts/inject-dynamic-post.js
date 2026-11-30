'use strict';
const fs = require('node:fs');
const path = require('node:path');
const root = path.resolve(__dirname, '..');
const out = path.join(root, 'dist');

fs.copyFileSync(path.join(root, 'src', 'markdown-renderer.js'), path.join(out, 'assets', 'markdown-renderer.js'));
fs.copyFileSync(path.join(root, 'src', 'dynamic-post.js'), path.join(out, 'assets', 'dynamic-post.js'));

const pages = path.join(out, 'blog');
if (fs.existsSync(pages)) {
  function visit(directory) {
    for (const entry of fs.readdirSync(directory, { withFileTypes: true })) {
      const file = path.join(directory, entry.name);
      if (entry.isDirectory()) {
        visit(file);
      } else if (entry.name === 'index.html') {
        let html = fs.readFileSync(file, 'utf8');
        const match = html.match(/<script type="application\/json" id="post-slug">([\s\S]*?)<\/script>/);
        if (match) {
          const scripts = `<script src="/assets/markdown-renderer.js" defer></script><script type="application/json" id="dynamic-post">${match[1]}</script><script src="/assets/dynamic-post.js" defer></script>`;
          if (!html.includes('/assets/markdown-renderer.js')) html = html.replace('</body>', `${scripts}</body>`);
        }
        fs.writeFileSync(file, html);
      }
    }
  }
  visit(pages);
}
