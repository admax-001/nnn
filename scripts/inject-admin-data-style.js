'use strict';
const fs = require('node:fs');
const path = require('node:path');
const root = path.resolve(__dirname, '..');
const out = path.join(root, 'dist');
const css = `\n.admin-live-badge[data-source="d1"]{color:#4b8a6e;background:#edf6f1;border-color:#dcece3}.admin-live-badge[data-source="demo"]{color:#a67b45;background:#fbf5eb;border-color:#eee1cc}\n`;
fs.appendFileSync(path.join(out, 'assets', 'site.css'), css);
