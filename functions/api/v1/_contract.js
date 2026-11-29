export const CONTRACT_VERSION = 'v1';

export function success(data, message = 'ok') {
  return { code: 0, message, data };
}

export function failure(code, message, data = null) {
  return { code, message, data };
}

export const ERROR_CODES = Object.freeze({
  UNAUTHORIZED: 401001,
  FORBIDDEN: 403001,
  NOT_FOUND: 404001,
  VALIDATION: 422001,
  RATE_LIMITED: 429001,
  SERVER_ERROR: 500001,
});

export function pageData(items, total, page, pageSize) {
  return { items, total, page, pageSize };
}

export function ensureCorsHeaders(origin, allowedOrigins) {
  const allowed = allowedOrigins.has(origin);
  return {
    'Access-Control-Allow-Origin': allowed ? origin : 'null',
    'Vary': 'Origin',
  };
}
