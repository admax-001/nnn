import type { KVNamespaceLike } from '../env';

const memoryStore = new Map<string, { value: string; expiresAt: number }>();

export const CACHE_KEYS = {
  homeFeed: (version: number) => `peanut:v${version}:home:feed`,
  categories: 'peanut:categories',
  publicSettings: 'peanut:settings:public',
  eventDetail: (id: number | string) => `peanut:event:${id}`,
  publicReport: (id: number | string) => `peanut:report:${id}`,
  jobStatus: (id: string) => `peanut:job:${id}`,
  feedVersion: 'peanut:meta:feed_version',
};

export async function kvGetJson<T>(kv: KVNamespaceLike | undefined, key: string): Promise<T | null> {
  try {
    if (kv) {
      const val = await kv.get(key, 'json');
      return (val as T) ?? null;
    }
    const entry = memoryStore.get(key);
    if (!entry) return null;
    if (entry.expiresAt > 0 && Date.now() > entry.expiresAt) {
      memoryStore.delete(key);
      return null;
    }
    return JSON.parse(entry.value) as T;
  } catch {
    return null;
  }
}

export async function kvSetJson(
  kv: KVNamespaceLike | undefined,
  key: string,
  value: unknown,
  ttlSeconds = 120
): Promise<void> {
  try {
    const serialized = JSON.stringify(value);
    if (kv) {
      await kv.put(key, serialized, { expirationTtl: Math.max(60, ttlSeconds) });
      return;
    }
    memoryStore.set(key, {
      value: serialized,
      expiresAt: Date.now() + Math.max(5, ttlSeconds) * 1000,
    });
  } catch {
    // Cache failures must never break D1-backed requests
  }
}

export async function kvDelete(kv: KVNamespaceLike | undefined, key: string): Promise<void> {
  try {
    if (kv) {
      await kv.delete(key);
      return;
    }
    memoryStore.delete(key);
  } catch {
    // ignore
  }
}

export async function getFeedVersion(kv: KVNamespaceLike | undefined): Promise<number> {
  const val = await kvGetJson<number>(kv, CACHE_KEYS.feedVersion);
  return typeof val === 'number' && val > 0 ? val : 1;
}

export async function bumpFeedVersion(kv: KVNamespaceLike | undefined): Promise<number> {
  const next = (await getFeedVersion(kv)) + 1;
  await kvSetJson(kv, CACHE_KEYS.feedVersion, next, 86400 * 30);
  return next;
}
