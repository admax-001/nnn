'use strict';
const fs = require('node:fs');
const path = require('node:path');
const root = path.resolve(__dirname, '..');
const out = path.join(root, 'dist');
const index = path.join(out, 'admin', 'canvas', 'index.html');
const admin = path.join(out, 'admin', 'index.html');
if (!fs.existsSync(index)) throw new Error('dist/admin/canvas/index.html missing; run static builder first.');
fs.copyFileSync(path.join(root, 'src', 'announcement-banner.js'), path.join(out, 'assets', 'announcement-banner.js'));
const adminAnnouncementSrc = path.join(root, 'src', 'announcement-admin.js');
const hasAdminAnnouncement = fs.existsSync(adminAnnouncementSrc);
if (hasAdminAnnouncement) {
  fs.copyFileSync(adminAnnouncementSrc, path.join(out, 'assets', 'announcement-admin.js'));
}
const css = `\n.site-announcement{position:relative;z-index:20;display:flex;align-items:center;justify-content:center;gap:16px;min-height:42px;padding:8px 48px;background:#f0f8f8;border-bottom:1px solid #e0eeee;color:#365b60;font-size:13px}.site-announcement p{margin:0;text-align:center;white-space:pre-wrap;overflow-wrap:anywhere}.site-announcement button{position:absolute;right:14px;top:50%;transform:translateY(-50%);border:0;background:transparent;color:inherit;font-size:20px;cursor:pointer}\n`;
fs.appendFileSync(path.join(out, 'assets', 'site.css'), css);
function addScript(file, source) {
  if (!fs.existsSync(file)) return;
  let html = fs.readFileSync(file, 'utf8');
  const tag = `<script src="/assets/${source}" defer></script>`;
  if (!html.includes(tag)) html = html.replace('</body>', `${tag}</body>`);
  fs.writeFileSync(file, html);
}
addScript(index, 'announcement-banner.js');
if (hasAdminAnnouncement) addScript(admin, 'announcement-admin.js');
