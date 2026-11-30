'use strict';

const { spawnSync } = require('node:child_process');

const project = process.env.CLOUDFLARE_PAGES_PROJECT;
const branch = process.env.CLOUDFLARE_PAGES_BRANCH || 'main';
if (!project || !/^[a-z0-9][a-z0-9-]*$/.test(project)) {
  console.error('Set CLOUDFLARE_PAGES_PROJECT to the existing Cloudflare Pages project name.');
  process.exit(1);
}
if (!/^[A-Za-z0-9._/-]+$/.test(branch)) {
  console.error('CLOUDFLARE_PAGES_BRANCH contains unsupported characters.');
  process.exit(1);
}

const args = ['--yes', 'wrangler@4', 'pages', 'deploy', 'dist', '--project-name', project, '--branch', branch];
const result = spawnSync('npx', args, { stdio: 'inherit', shell: process.platform === 'win32' });
if (result.error) {
  console.error(`Could not start Wrangler: ${result.error.message}`);
  process.exit(1);
}
process.exit(result.status ?? 1);
