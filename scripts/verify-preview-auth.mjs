#!/usr/bin/env node
'use strict';

import fs from 'node:fs';
import path from 'node:path';

const root = path.resolve(import.meta.dirname, '..');
const requiredFiles = [
  'migrations/0001_initial_schema.sql',
  'migrations/0002_auth_attempts.sql',
  'functions/api/v1/auth/_auth.js',
  'functions/api/v1/auth/bootstrap.js',
  'functions/api/v1/auth/login.js',
  'functions/api/v1/auth/me.js',
  'functions/api/v1/auth/logout.js',
];

let failed = false;
for (const file of requiredFiles) {
  const exists = fs.existsSync(path.join(root, file));
  console.log(`${exists ? 'PASS' : 'FAIL'} ${file}`);
  if (!exists) failed = true;
}

for (const secret of ['ADMIN_SESSION_SECRET', 'ADMIN_BOOTSTRAP_TOKEN']) {
  if (!process.env[secret]) console.log(`WARN ${secret} is not available to this local process (expected for deployed Pages secrets)`);
}

if (failed) process.exit(1);
console.log('Preview auth deployment prerequisites are present.');
