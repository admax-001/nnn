import type { ApiResponse } from '@/shared/types';

let inMemoryToken: string | null = null;

export function setAuthToken(token: string | null) {
  inMemoryToken = token;
}

export async function apiFetch<T = any>(
  path: string,
  options: RequestInit = {}
): Promise<ApiResponse<T>> {
  const headers = new Headers(options.headers || {});
  if (inMemoryToken && !headers.has('Authorization')) {
    headers.set('Authorization', `Bearer ${inMemoryToken}`);
  }
  if (options.body && !(options.body instanceof FormData) && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }
  headers.set('Accept', 'application/json');

  const res = await fetch(path, {
    ...options,
    headers,
    credentials: 'include',
  });

  const payload = (await res.json().catch(() => null)) as ApiResponse<T> | null;
  if (!payload || typeof payload.success !== 'boolean') {
    return {
      success: res.ok,
      data: (payload as any) ?? null,
      error: res.ok
        ? null
        : { code: `HTTP_${res.status}`, message: `请求失败（HTTP ${res.status}）` },
      requestId: res.headers.get('X-Request-Id') || '',
    };
  }
  return payload;
}

export function formatBytes(bytes: number): string {
  if (!bytes || bytes <= 0) return '0 B';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / 1024 / 1024).toFixed(2)} MB`;
}
