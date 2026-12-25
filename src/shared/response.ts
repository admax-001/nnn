import type { ApiResponse } from './types';

export function makeRequestId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `req-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}

export function okPayload<T>(data: T, requestId: string): ApiResponse<T> {
  return {
    success: true,
    data,
    error: null,
    requestId,
  };
}

export function errPayload(
  code: string,
  message: string,
  requestId: string,
  details?: unknown
): ApiResponse<null> {
  return {
    success: false,
    data: null,
    error: details !== undefined ? { code, message, details } : { code, message },
    requestId,
  };
}
