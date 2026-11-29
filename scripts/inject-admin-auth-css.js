'use strict';
const fs = require('node:fs');
const path = require('node:path');
const root = path.resolve(__dirname, '..');
const output = path.join(root, 'dist');
const source = path.join(root, 'src', 'admin-auth.css');
const target = path.join(output, 'assets', 'admin-auth.css');
const adminRoot = path.join(output, 'admin');
if (!fs.existsSync(adminRoot)) throw new Error('dist/admin missing; run admin page generators first.');
fs.copyFileSync(source, target);
function visit(directory) {
  for (const entry of fs.readdirSync(directory, { withFileTypes: true })) {
    const file = path.join(directory, entry.name);
    if (entry.isDirectory()) { visit(file); continue; }
    if (!entry.isFile() || !entry.name.endsWith('.html')) continue;
    let html = fs.readFileSync(file, 'utf8');
    const link = '<link rel="stylesheet" href="/assets/admin.css">';
    if (!html.includes('/assets/admin-auth.css')) html = html.replace(link, `${link}<link rel="stylesheet" href="/assets/admin-auth.css">`);
    fs.writeFileSync(file, html);
  }
}
visit(adminRoot);
