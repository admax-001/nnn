'use strict';
const fs = require('node:fs');
const path = require('node:path');

const root = path.resolve(__dirname, '..');
const output = path.join(root, 'dist');
const source = path.join(root, 'src', 'admin.css');
const target = path.join(output, 'assets', 'admin.css');
const adminRoot = path.join(output, 'admin');

if (!fs.existsSync(path.join(output, 'index.html'))) {
  throw new Error('dist/index.html missing; run the site builder first.');
}
if (!fs.existsSync(adminRoot)) {
  throw new Error('dist/admin missing; run scripts/inject-admin.js first.');
}
fs.copyFileSync(source, target);

function visit(directory) {
  for (const entry of fs.readdirSync(directory, { withFileTypes: true })) {
    const file = path.join(directory, entry.name);
    if (entry.isDirectory()) {
      visit(file);
      continue;
    }
    if (!entry.isFile() || !entry.name.endsWith('.html')) continue;
    let html = fs.readFileSync(file, 'utf8');
    if (html.includes('/assets/admin.css')) continue;
    const siteStylesheet = '<link rel="stylesheet" href="/assets/site.css">';
    if (!html.includes(siteStylesheet)) {
      throw new Error(`Could not find site stylesheet link in ${path.relative(output, file)}.`);
    }
    html = html.replace(siteStylesheet, `${siteStylesheet}<link rel="stylesheet" href="/assets/admin.css">`);
    fs.writeFileSync(file, html);
  }
}

visit(adminRoot);
console.log('Applied Scheme A admin theme to dashboard and module pages.');
