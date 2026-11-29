'use strict';
const fs = require('node:fs');
const path = require('node:path');
const root = path.resolve(__dirname, '..');
const out = path.join(root, 'dist');
const adminRoot = path.join(out, 'admin');
if (!fs.existsSync(adminRoot)) throw new Error('dist/admin missing; run admin page generators first.');
fs.copyFileSync(path.join(root, 'src', 'admin-auth.js'), path.join(out, 'assets', 'admin-auth.js'));
function visit(directory) {
  for (const entry of fs.readdirSync(directory, { withFileTypes: true })) {
    const file = path.join(directory, entry.name);
    if (entry.isDirectory()) { visit(file); continue; }
    if (!entry.isFile() || !entry.name.endsWith('.html')) continue;
    let html = fs.readFileSync(file, 'utf8');
    if (!html.includes('/assets/admin-auth.js')) html = html.replace('</body>', '<script src="/assets/admin-auth.js" defer></script></body>');
    fs.writeFileSync(file, html);
  }
}
visit(adminRoot);
