import type { PeanutEnv } from '../env';
import type { StorageStatusDTO } from '../../shared/types';
import { parseAllowedHosts, validateExternalHttpsUrl } from '../utils/security';
import {
  StorageAdapterError,
  type StorageProviderAdapter,
  type UploadFileInput,
  type UploadFileResult,
} from './adapter';

export const ALLOWED_IMAGE_MIMES = new Set([
  'image/jpeg',
  'image/png',
  'image/webp',
  'image/gif',
  'image/avif',
]);

export const ALLOWED_VIDEO_MIMES = new Set([
  'video/mp4',
  'video/webm',
  'video/quicktime',
  'video/x-m4v',
]);

// Minimal 1x1 transparent PNG bytes for real upload verification test
const TINY_PNG_BYTES = Uint8Array.from([
  137, 80, 78, 71, 13, 10, 26, 10, 0, 0, 0, 13, 73, 72, 68, 82, 0, 0, 0, 1, 0, 0, 0, 1, 8, 6, 0, 0,
  0, 31, 21, 196, 137, 0, 0, 0, 13, 73, 68, 65, 84, 120, 156, 99, 248, 207, 192, 0, 0, 3, 1, 1, 0,
  24, 221, 141, 176, 0, 0, 0, 0, 73, 69, 78, 68, 174, 66, 96, 130,
]);

/**
 * 解析外部图床返回 URL，兼容：
 * - data[0].src
 * - data[0].url
 * - data.url
 * - url
 * 相对路径自动通过 IMG_BASE_URL 拼接完整 HTTPS 地址。
 */
export function parseImgbedUrl(payload: unknown, baseUrl: string): string | null {
  if (!payload || typeof payload !== 'object') return null;
  let raw = '';
  if (Array.isArray(payload)) {
    const first = payload[0] as Record<string, unknown> | undefined;
    raw = String(first?.src || first?.url || '');
  } else {
    const obj = payload as Record<string, unknown>;
    if (Array.isArray(obj.data) && obj.data[0] && typeof obj.data[0] === 'object') {
      const first = obj.data[0] as Record<string, unknown>;
      raw = String(first.src || first.url || '');
    } else if (obj.data && typeof obj.data === 'object') {
      const dataObj = obj.data as Record<string, unknown>;
      raw = String(dataObj.url || dataObj.src || '');
    } else if (typeof obj.url === 'string') {
      raw = obj.url;
    } else if (typeof obj.src === 'string') {
      raw = obj.src;
    }
  }
  raw = raw.trim();
  if (!raw) return null;
  if (/^https?:\/\//i.test(raw)) return raw;
  const normalizedBase = baseUrl.replace(/\/+$/, '');
  const normalizedPath = raw.startsWith('/') ? raw : `/${raw}`;
  return `${normalizedBase}${normalizedPath}`;
}

export function buildImgbedAuthHeader(rawToken: string): string {
  const token = rawToken.trim();
  if (/^bearer\s+/i.test(token)) return token;
  return token;
}

export async function forwardToImgbed(options: {
  file: File;
  apiUrl: string;
  baseUrl: string;
  token: string;
  allowedHosts: Set<string>;
  fetchImpl?: typeof fetch;
}): Promise<{ externalUrl: string; objectPath: string }> {
  const { file, apiUrl, baseUrl, token, allowedHosts, fetchImpl = fetch } = options;

  if (!token || !token.trim()) {
    throw new StorageAdapterError(
      'TOKEN_MISSING',
      'IMG_API_TOKEN 尚未配置，请在 Cloudflare Secrets 或本地 .env.local 中设置后重试。',
      503
    );
  }

  const checkedUrl = validateExternalHttpsUrl(apiUrl, allowedHosts);
  if (!checkedUrl.ok) {
    throw new StorageAdapterError('API_URL_INVALID', `图床 API 地址无效：${checkedUrl.reason}`, 400);
  }

  const form = new FormData();
  form.append('file', file, file.name || 'upload.bin');

  let res: Response;
  try {
    res = await fetchImpl(checkedUrl.url.toString(), {
      method: 'POST',
      headers: {
        Authorization: buildImgbedAuthHeader(token),
      },
      body: form,
    });
  } catch (err: any) {
    throw new StorageAdapterError(
      'NETWORK_ERROR',
      `连接外部图床失败：${err?.message || '网络请求异常'}`,
      502
    );
  }

  if (res.status === 401 || res.status === 403) {
    throw new StorageAdapterError(
      'TOKEN_INVALID',
      `外部图床拒绝访问（HTTP ${res.status}），请检查 IMG_API_TOKEN 是否有效。`,
      502
    );
  }

  let body: unknown = null;
  const text = await res.text();
  try {
    body = JSON.parse(text);
  } catch {
    body = null;
  }

  if (!res.ok) {
    throw new StorageAdapterError(
      'IMGBED_RESPONSE_INVALID',
      `外部图床返回错误（HTTP ${res.status}）${body ? '' : '，响应非有效 JSON'}`,
      502
    );
  }

  const externalUrl = parseImgbedUrl(body, baseUrl);
  if (!externalUrl) {
    throw new StorageAdapterError(
      'IMGBED_RESPONSE_INVALID',
      '外部图床返回格式异常，未找到 data[0].src / data[0].url / data.url / url 字段。',
      502
    );
  }

  let objectPath = externalUrl;
  try {
    objectPath = new URL(externalUrl).pathname;
  } catch {
    // keep raw
  }

  return { externalUrl, objectPath };
}

export class ImgbedStorageProvider implements StorageProviderAdapter {
  readonly providerKey = 'imgbed-api';
  readonly providerName = '花生外部图床服务';
  readonly strategy = 'imgbed-api';

  private apiUrl: string;
  private baseUrl: string;
  private token: string;
  private allowedHosts: Set<string>;
  private maxImageBytes: number;
  private maxVideoBytes: number;

  constructor(env: PeanutEnv) {
    this.apiUrl = String(env.IMG_API_URL || 'https://tk.wyzshy.dpdns.org/upload').trim();
    this.baseUrl = String(env.IMG_BASE_URL || 'https://tk.wyzshy.dpdns.org').trim().replace(/\/+$/, '');
    this.token = String(env.IMG_API_TOKEN || '').trim();
    this.allowedHosts = parseAllowedHosts(env.STORAGE_ALLOWED_HOSTS);
    // Automatically allow the configured imgbed host itself only if non-private
    try {
      const apiHost = new URL(this.apiUrl).hostname.toLowerCase();
      if (apiHost === 'tk.wyzshy.dpdns.org') this.allowedHosts.add(apiHost);
    } catch {
      // ignore
    }
    const maxImgMb = Math.max(1, Number(env.MAX_IMAGE_SIZE_MB || 5) || 5);
    const maxVidMb = Math.max(1, Number(env.MAX_VIDEO_SIZE_MB || 25) || 25);
    this.maxImageBytes = Math.round(maxImgMb * 1024 * 1024);
    this.maxVideoBytes = Math.round(maxVidMb * 1024 * 1024);
  }

  getLimits() {
    return {
      maxImageBytes: this.maxImageBytes,
      maxVideoBytes: this.maxVideoBytes,
    };
  }

  getApiUrl() {
    return this.apiUrl;
  }

  getBaseUrl() {
    return this.baseUrl;
  }

  isTokenConfigured() {
    return this.token.length > 0;
  }

  async upload(input: UploadFileInput): Promise<UploadFileResult> {
    const { file, kind } = input;
    const mime = (file.type || '').toLowerCase();

    if (kind === 'image') {
      if (!ALLOWED_IMAGE_MIMES.has(mime)) {
        throw new StorageAdapterError(
          'UNSUPPORTED_FILE_TYPE',
          `不支持的图片格式（${mime || '未知'}），仅允许 JPG/PNG/WebP/GIF/AVIF。`,
          415
        );
      }
      if (file.size > this.maxImageBytes) {
        throw new StorageAdapterError(
          'FILE_TOO_LARGE',
          `图片超过大小限制（最大 ${Math.round(this.maxImageBytes / 1024 / 1024)}MB）。`,
          413
        );
      }
    } else if (kind === 'video') {
      if (!ALLOWED_VIDEO_MIMES.has(mime)) {
        throw new StorageAdapterError(
          'UNSUPPORTED_FILE_TYPE',
          `不支持的视频格式（${mime || '未知'}），仅允许 MP4/WebM/MOV/M4V。`,
          415
        );
      }
      if (file.size > this.maxVideoBytes) {
        throw new StorageAdapterError(
          'FILE_TOO_LARGE',
          `视频超过大小限制（最大 ${Math.round(this.maxVideoBytes / 1024 / 1024)}MB）。`,
          413
        );
      }
    } else {
      const isImg = ALLOWED_IMAGE_MIMES.has(mime);
      const isVid = ALLOWED_VIDEO_MIMES.has(mime);
      if (!isImg && !isVid) {
        throw new StorageAdapterError(
          'UNSUPPORTED_FILE_TYPE',
          `不支持的文件类型（${mime || '未知'}）。`,
          415
        );
      }
      const limit = isVid ? this.maxVideoBytes : this.maxImageBytes;
      if (file.size > limit) {
        throw new StorageAdapterError(
          'FILE_TOO_LARGE',
          `文件超出大小限制（最大 ${Math.round(limit / 1024 / 1024)}MB）。`,
          413
        );
      }
    }

    const { externalUrl, objectPath } = await forwardToImgbed({
      file,
      apiUrl: this.apiUrl,
      baseUrl: this.baseUrl,
      token: this.token,
      allowedHosts: this.allowedHosts,
    });

    return {
      externalUrl,
      objectPath,
      fileName: file.name || 'upload',
      mimeType: mime || 'application/octet-stream',
      sizeBytes: file.size,
      providerKey: this.providerKey,
    };
  }

  async testConnection(): Promise<{
    ok: boolean;
    testUrl?: string;
    message: string;
    errorCode?: StorageStatusDTO['lastError'] extends string ? any : any;
  }> {
    if (!this.token) {
      return {
        ok: false,
        errorCode: 'TOKEN_MISSING',
        message: 'Token 未配置：请先设置 Worker Secret IMG_API_TOKEN，不能仅凭普通 URL 可访问视为验证成功。',
      };
    }
    try {
      const testFile = new File([TINY_PNG_BYTES], `peanut-probe-${Date.now()}.png`, {
        type: 'image/png',
      });
      const result = await forwardToImgbed({
        file: testFile,
        apiUrl: this.apiUrl,
        baseUrl: this.baseUrl,
        token: this.token,
        allowedHosts: this.allowedHosts,
      });
      return {
        ok: true,
        testUrl: result.externalUrl,
        message: '实际上传探针测试成功！外部图床 API 与 IMG_API_TOKEN 验证通过。',
      };
    } catch (err: any) {
      return {
        ok: false,
        errorCode: err?.code || 'NETWORK_ERROR',
        message: err?.message || '连接测试失败。',
      };
    }
  }

  getCapabilities(): StorageStatusDTO['capabilities'] {
    return {
      uploadImage: true,
      uploadVideo: true,
      uploadMultiple: true,
      listFiles: 'd1_metadata',
      deleteExternalFile: false,
      manualUrlRegister: true,
    };
  }

  getPendingEndpoints(): string[] {
    return [
      '外部图床删除接口（需图床方确认 API 路径后才可物理删除远端文件；当前仅软删除 D1 元数据记录）',
      '外部图床文件列表接口（当前通过 D1 storage_objects 元数据表返回文件列表）',
    ];
  }
}
