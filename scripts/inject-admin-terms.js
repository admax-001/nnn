'use strict';
const fs = require('node:fs');
const path = require('node:path');
const root = path.resolve(__dirname, '..');
const out = path.join(root, 'dist');
const admin = path.join(out, 'admin');
fs.copyFileSync(path.join(root, 'src', 'admin-terms.js'), path.join(out, 'assets', 'admin-terms.js'));
for (const name of ['categories', 'tags']) {
  const file = path.join(admin, name, 'index.html');
  if (!fs.existsSync(file)) continue;
  let html = fs.readFileSync(file, 'utf8');
  if (!html.includes('/assets/admin-terms.js')) html = html.replace('</body>', '<script src="/assets/admin-terms.js" defer></script></body>');
  fs.writeFileSync(file, html);
}
