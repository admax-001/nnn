'use strict';
const fs = require('node:fs');
const path = require('node:path');
const root = path.resolve(__dirname, '..');
const out = path.join(root, 'dist');
const homePath = path.join(out, 'admin', 'canvas', 'index.html');
const cssPath = path.join(out, 'assets', 'site.css');
if (!fs.existsSync(homePath)) throw new Error('dist/admin/canvas/index.html missing; run the site builder first.');
let html = fs.readFileSync(homePath, 'utf8');
if (!html.includes('href="/admin/"')) {
  const topActions = '<div class="top-actions">';
  if (!html.includes(topActions)) throw new Error('Could not find canvas navigation for the admin entry.');
  html = html.replace(topActions, `${topActions}<a class="admin-entry" href="/">← 前台分析</a><a class="admin-entry" href="/admin/">返回管理台</a>`);
  const drawerAnchor = '<div class="drawer-label">主题';
  if (html.includes(drawerAnchor)) {
    html = html.replace(drawerAnchor, '<a class="drawer-admin-entry" href="/admin/"><span>▦</span> 返回管理台 <span aria-hidden="true">↗</span></a>' + drawerAnchor);
  }
  fs.writeFileSync(homePath, html);
}
if (!fs.existsSync(cssPath)) throw new Error('dist/assets/site.css missing; run the site builder first.');
const css = `\n.admin-entry{display:inline-flex;align-items:center;justify-content:center;min-height:32px;padding:0 12px;border:1px solid #e7e9ed;border-radius:18px;color:#666e78;font-size:11px;transition:background .16s,border-color .16s,color .16s}.admin-entry:hover{background:#f5f7f9;border-color:#d8dce2;color:#292d34}.drawer-admin-entry{height:39px;margin:0 0 8px;padding:0 10px;border:1px solid #e7eaee;border-radius:10px;background:#fff;display:flex;align-items:center;gap:11px;color:#59616b;font-size:11px}.drawer-admin-entry span:first-child{width:19px;text-align:center;font-size:16px}.drawer-admin-entry span:last-child{margin-left:auto;color:#9da4ad}@media(max-width:760px){.admin-entry{min-height:30px;padding:0 10px;font-size:10px}}\n`;
let existingCss = fs.readFileSync(cssPath, 'utf8');
if (!existingCss.includes('.drawer-admin-entry{')) fs.appendFileSync(cssPath, css);
