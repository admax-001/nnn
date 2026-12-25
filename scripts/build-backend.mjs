import path from 'node:path';
import fs from 'node:fs';
import { build } from 'esbuild';

const root = path.resolve(import.meta.dirname, '..');
const outDir = path.join(root, 'dist-worker');
fs.mkdirSync(outDir, { recursive: true });

await build({
  entryPoints: [path.join(root, 'src', 'server', 'worker-entry.ts')],
  outfile: path.join(outDir, 'worker.mjs'),
  bundle: true,
  format: 'esm',
  platform: 'neutral',
  target: 'es2022',
  conditions: ['workerd', 'worker', 'browser', 'module', 'import'],
  mainFields: ['module', 'main'],
  external: ['node:*'],
  logLevel: 'info',
});

console.log('Built Peanut Hono Cloudflare Worker bundle at dist-worker/worker.mjs');
