import { useCallback, useEffect, useState } from 'react';
import type { AuthUserDTO } from '@/shared/types';

// Bearer token is held in JS memory only (never localStorage) alongside HttpOnly session cookies.
let memoryToken: string | null = null;

export function getPeanutAuthToken(): string | null {
  return memoryToken;
}

interface AuthApiEnvelope<T> {
  success: boolean;
  data: T | null;
  error: { code: string; message: string } | null;
}

async function authFetch<T>(url: string, init: RequestInit = {}): Promise<AuthApiEnvelope<T>> {
  const headers = new Headers(init.headers);
  if (!headers.has('Content-Type') && init.body) {
    headers.set('Content-Type', 'application/json');
  }
  if (memoryToken && !headers.has('Authorization')) {
    headers.set('Authorization', `Bearer ${memoryToken}`);
  }
  try {
    const res = await fetch(url, {
      ...init,
      headers,
      credentials: 'include',
      cache: 'no-store',
    });
    const json = (await res.json()) as AuthApiEnvelope<T>;
    return json;
  } catch {
    return {
      success: false,
      data: null,
      error: { code: 'NETWORK_ERROR', message: '网络请求失败，请检查连接后重试。' },
    };
  }
}

export function useAuth() {
  const [user, setUser] = useState<AuthUserDTO | null>(null);
  const [checking, setChecking] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [pendingRoute, setPendingRoute] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    setChecking(true);
    const res = await authFetch<{ authenticated: boolean; user: AuthUserDTO | null }>(
      '/api/v1/auth/status'
    );
    if (res.success && res.data) {
      setUser(res.data.user || null);
    } else {
      setUser(null);
    }
    setChecking(false);
  }, []);

  useEffect(() => {
    refresh();
  }, [refresh]);

  const openLogin = useCallback((targetHash?: string) => {
    setError('');
    setPendingRoute(targetHash || null);
    setModalOpen(true);
  }, []);

  const closeLogin = useCallback(() => {
    setModalOpen(false);
    setError('');
  }, []);

  const login = useCallback(async (username: string, password: string): Promise<{ ok: boolean; redirectTo: string | null }> => {
    setSubmitting(true);
    setError('');
    const res = await authFetch<{ user: AuthUserDTO; token?: string }>('/api/v1/auth/login', {
      method: 'POST',
      body: JSON.stringify({ username: username.trim(), password }),
    });
    setSubmitting(false);
    if (res.success && res.data?.user) {
      memoryToken = res.data.token || null;
      setUser(res.data.user);
      setModalOpen(false);
      const target = pendingRoute;
      setPendingRoute(null);
      return { ok: true, redirectTo: target };
    }
    setError(res.error?.message || '登录失败，请检查账号和密码。');
    return { ok: false, redirectTo: null };
  }, [pendingRoute]);

  const register = useCallback(
    async (username: string, password: string, displayName?: string): Promise<{ ok: boolean; redirectTo: string | null }> => {
      setSubmitting(true);
      setError('');
      const res = await authFetch<{ user: AuthUserDTO; token?: string }>('/api/v1/auth/register', {
        method: 'POST',
        body: JSON.stringify({
          username: username.trim(),
          password,
          displayName: displayName?.trim() || undefined,
        }),
      });
      setSubmitting(false);
      if (res.success && res.data?.user) {
        memoryToken = res.data.token || null;
        setUser(res.data.user);
        setModalOpen(false);
        const target = pendingRoute;
        setPendingRoute(null);
        return { ok: true, redirectTo: target };
      }
      setError(res.error?.message || '注册失败，请检查输入信息。');
      return { ok: false, redirectTo: null };
    },
    [pendingRoute]
  );

  const logout = useCallback(async () => {
    await authFetch('/api/v1/auth/logout', { method: 'POST' });
    memoryToken = null;
    setUser(null);
    setPendingRoute(null);
  }, []);

  return {
    user,
    isAuthenticated: Boolean(user),
    checking,
    submitting,
    error,
    modalOpen,
    openLogin,
    closeLogin,
    login,
    register,
    logout,
    refresh,
  };
}
