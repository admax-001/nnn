const encoder = new TextEncoder();

export function nowIso(): string {
  return new Date().toISOString();
}

export function slugify(value: string): string {
  const cleaned = String(value || '')
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9\u4e00-\u9fff]+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 64);
  return cleaned || `item-${Date.now().toString(36)}`;
}

export async function sha256Hex(input: string | ArrayBuffer | Uint8Array): Promise<string> {
  const data =
    typeof input === 'string'
      ? encoder.encode(input)
      : input instanceof Uint8Array
        ? input
        : new Uint8Array(input);
  const hash = await crypto.subtle.digest('SHA-256', data);
  return Array.from(new Uint8Array(hash))
    .map(b => b.toString(16).padStart(2, '0'))
    .join('');
}

export function isPrivateOrLocalHostname(hostname: string): boolean {
  const host = hostname.toLowerCase().trim().replace(/^\[|\]$/g, '');
  if (!host) return true;
  if (
    host === 'localhost' ||
    host === '127.0.0.1' ||
    host === '0.0.0.0' ||
    host === '::1' ||
    host === 'metadata.google.internal' ||
    host === '169.254.169.254' ||
    host.endsWith('.local') ||
    host.endsWith('.internal')
  ) {
    return true;
  }
  const ipv4 = host.match(/^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/);
  if (ipv4) {
    const [a, b] = [Number(ipv4[1]), Number(ipv4[2])];
    if (a === 10 || a === 127 || a === 0) return true;
    if (a === 169 && b === 254) return true;
    if (a === 172 && b >= 16 && b <= 31) return true;
    if (a === 192 && b === 168) return true;
    if (a === 100 && b >= 64 && b <= 127) return true;
  }
  return false;
}

export function parseAllowedHosts(raw?: string): Set<string> {
  const hosts = new Set<string>(['tk.wyzshy.dpdns.org']);
  for (const part of String(raw || '').split(',')) {
    const h = part.trim().toLowerCase();
    if (h && !isPrivateOrLocalHostname(h)) hosts.add(h);
  }
  return hosts;
}

export function validateExternalHttpsUrl(
  rawUrl: string,
  allowedHosts?: Set<string>
): { ok: true; url: URL } | { ok: false; reason: string } {
  let parsed: URL;
  try {
    parsed = new URL(String(rawUrl || '').trim());
  } catch {
    return { ok: false, reason: 'URL 格式无效。' };
  }
  if (parsed.protocol !== 'https:') {
    return { ok: false, reason: '外部接口或存储地址必须使用 HTTPS 协议。' };
  }
  if (isPrivateOrLocalHostname(parsed.hostname)) {
    return { ok: false, reason: '禁止访问内网或本地地址。' };
  }
  if (allowedHosts && !allowedHosts.has(parsed.hostname.toLowerCase())) {
    return { ok: false, reason: `域名 ${parsed.hostname} 不在允许的白名单内。` };
  }
  return { ok: true, url: parsed };
}

export function validateSafePublicUrl(rawUrl: string): boolean {
  if (!rawUrl) return false;
  try {
    const parsed = new URL(rawUrl);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') return false;
    return !isPrivateOrLocalHostname(parsed.hostname);
  } catch {
    return false;
  }
}

export function sanitizeAuditSummary(value: unknown, maxLen = 400): string {
  if (value === undefined || value === null) return '';
  let text = typeof value === 'string' ? value : JSON.stringify(value);
  text = text.replace(
    /(token|password|secret|cookie|authorization|api[_-]?key)["']?\s*[:=]\s*["']?[^"',}\s]+/gi,
    '$1=[REDACTED]'
  );
  return text.slice(0, maxLen);
}

export function isSameOriginRequest(request: Request): boolean {
  const origin = request.headers.get('Origin');
  if (!origin) {
    const secFetch = request.headers.get('Sec-Fetch-Site');
    if (secFetch === 'cross-site') return false;
    return true;
  }
  try {
    const parsedOrigin = new URL(origin);
    const reqUrl = new URL(request.url);
    if (parsedOrigin.origin === reqUrl.origin) return true;
    const forwardedHost = String(
      request.headers.get('X-Forwarded-Host') || request.headers.get('Host') || ''
    )
      .split(',')[0]
      .trim();
    if (forwardedHost && parsedOrigin.host === forwardedHost) return true;
    return false;
  } catch {
    return false;
  }
}

export function extractDomain(rawUrl: string): string {
  try {
    return new URL(rawUrl).hostname.toLowerCase();
  } catch {
    return '';
  }
}
