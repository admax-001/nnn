/**
 * Cloudflare Worker entry shim.
 * Delegates fetch/queue/scheduled and named peanutApp export to the bundled
 * Hono + Drizzle + Imgbed backend at dist-worker/worker.mjs (built by scripts/build-backend.mjs).
 */
import worker, { peanutApp } from '../dist-worker/worker.mjs';

export { peanutApp };
export default worker;
