'use strict';
const fs = require('node:fs');
const path = require('node:path');
const root = path.resolve(__dirname, '..');
const out = path.join(root, 'dist');
const adminRoot = path.join(out, 'admin');
const assets = path.join(out, 'assets');
const source = path.join(root, 'src', 'admin-resources.js');
const scriptPath = path.join(assets, 'admin-resources.js');
fs.copyFileSync(source, scriptPath);
for (const name of ['pages', 'comments', 'media', 'readers', 'projects']) {
  const directory = path.join(adminRoot, name);
  const file = path.join(directory, 'index.html');
  if (!fs.existsSync(file)) {
    fs.mkdirSync(directory, { recursive: true });
    const template = path.join(adminRoot, 'pages', 'index.html');
    if (!fs.existsSync(template)) throw new Error('admin pages have not been generated.');
    fs.copyFileSync(template, file);
  }
  let html = fs.readFileSync(file, 'utf8');
  const tag = '<script src="/assets/admin-resources.js" defer></script>';
  if (!html.includes(tag)) html = html.replace('</body>', `${tag}</body>`);
  fs.writeFileSync(file, html);
}
const navPath = path.join(adminRoot, 'index.html');
if (fs.existsSync(navPath)) {
  let html = fs.readFileSync(navPath, 'utf8');
  const nav = html.match(/<nav class="admin-nav" aria-label="后台导航">([\s\S]*?)<\/nav>/);
  if (nav) {
    const extras = [['projects','项目','▧'],['readers','读者','♙']]
      .filter(([id]) => !nav[1].includes(`/admin/${id}/`))
      .map(([id,title,icon]) => `<a class="admin-nav-link" href="/admin/${id}/"><span class="admin-nav-icon" aria-hidden="true">${icon}</span><span>${title}</span></a>`).join('');
    html = html.replace(nav[0], nav[0].replace('</nav>', `${extras}</nav>`));
  }
  fs.writeFileSync(navPath, html);
}
