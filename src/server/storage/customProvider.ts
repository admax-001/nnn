import type { PeanutEnv } from '../env';
import type { StorageStatusDTO } from '../../shared/types';
import { parseAllowedHosts, validateExternalHttpsUrl } from '../utils/security';
import {
  StorageAdapterError,
  type StorageProviderAdapter,
  type UploadFileInput,
  type UploadFileResult,
} from './adapter';
import { parseImgbedUrl } from './imgbedProvider';

/**
 * 自有外部存储通用适配器（CustomStorageProvider）。
 * 对于未确认的 API 端点，严格返回 PENDING_API_CONFIG，绝不伪造成功或假设其为 S3/MinIO。
 */
export class CustomStorageProvider implements StorageProviderAdapter {
  readonly providerKey = 'custom-storage';
  readonly providerName = '自有存储通用适配器';
  readonly strategy = 'custom-storage';

  private baseUrl: string;
  private apiBaseUrl: string;
  private publicBaseUrl: string;
  private uploadEndpoint: string;
  private deleteEndpoint: string;
  private listEndpoint: string;
  private token: string;
  private allowedHosts: Set<string>;
  private maxFileSize: number;

  constructor(env: PeanutEnv) {
    this.baseUrl = String(env.STORAGE_BASE_URL || env.IMG_BASE_URL || 'https://tk.wyzshy.dpdns.org').trim().replace(/\/+$/, '');
    this.apiBaseUrl = String(env.STORAGE_API_BASE_URL || '').trim().replace(/\/+$/, '');
    this.publicBaseUrl = String(env.STORAGE_PUBLIC_BASE_URL || this.baseUrl).trim().replace(/\/+$/, '');
    this.uploadEndpoint = String(env.STORAGE_UPLOAD_ENDPOINT || '').trim();
    this.deleteEndpoint = String(env.STORAGE_DELETE_ENDPOINT || '').trim();
    this.listEndpoint = String(env.STORAGE_LIST_ENDPOINT || '').trim();
    this.token = String(env.STORAGE_API_TOKEN || '').trim();
    this.allowedHosts = parseAllowedHosts(env.STORAGE_ALLOWED_HOSTS);
    this.maxFileSize = Math.max(1024 * 1024, Number(env.STORAGE_MAX_FILE_SIZE || 25 * 1024 * 1024) || 25 * 1024 * 1024);
  }

  private resolveEndpoint(endpoint: string): string | null {
    if (!endpoint) return null;
    if (/^https:\/\//i.test(endpoint)) return endpoint;
    if (!this.apiBaseUrl) return null;
    return `${this.apiBaseUrl}${endpoint.startsWith('/') ? endpoint : `/${endpoint}`}`;
  }

  async upload(input: UploadFileInput): Promise<UploadFileResult> {
    const uploadUrl = this.resolveEndpoint(this.uploadEndpoint);
    if (!uploadUrl) {
      throw new StorageAdapterError(
        'PENDING_API_CONFIG',
        'CustomStorageProvider 上传接口尚未配置（请提供 STORAGE_API_BASE_URL 与 STORAGE_UPLOAD_ENDPOINT）。',
        503
      );
    }
    if (!this.token) {
      throw new StorageAdapterError('TOKEN_MISSING', 'STORAGE_API_TOKEN 尚未配置。', 503);
    }
    const checked = validateExternalHttpsUrl(uploadUrl, this.allowedHosts);
    if (!checked.ok) {
      throw new StorageAdapterError('API_URL_INVALID', checked.reason, 400);
    }
    if (input.file.size > this.maxFileSize) {
      throw new StorageAdapterError(
        'FILE_TOO_LARGE',
        `文件超过配置上限（${Math.round(this.maxFileSize / 1024 / 1024)}MB）。`,
        413
      );
    }
    const form = new FormData();
    form.append('file', input.file, input.file.name || 'file.bin');
    const res = await fetch(checked.url.toString(), {
      method: 'POST',
      headers: { Authorization: this.token },
      body: form,
    });
    if (res.status === 401 || res.status === 403) {
      throw new StorageAdapterError('TOKEN_INVALID', `存储服务拒绝鉴权（HTTP ${res.status}）。`, 502);
    }
    const json = await res.json().catch(() => null);
    const url = parseImgbedUrl(json, this.publicBaseUrl);
    if (!res.ok || !url) {
      throw new StorageAdapterError('IMGBED_RESPONSE_INVALID', '自有存储上传响应异常。', 502);
    }
    return {
      externalUrl: url,
      objectPath: new URL(url).pathname,
      fileName: input.file.name || 'file',
      mimeType: input.file.type || 'application/octet-stream',
      sizeBytes: input.file.size,
      providerKey: this.providerKey,
    };
  }

  async listExternal(): Promise<{ supported: boolean; items: unknown[]; reason?: string }> {
    const listUrl = this.resolveEndpoint(this.listEndpoint);
    if (!listUrl) {
      return { supported: false, items: [], reason: 'STORAGE_LIST_ENDPOINT 待配置' };
    }
    if (!this.token) {
      return { supported: false, items: [], reason: 'STORAGE_API_TOKEN 未配置' };
    }
    const checked = validateExternalHttpsUrl(listUrl, this.allowedHosts);
    if (!checked.ok) return { supported: false, items: [], reason: checked.reason };
    const res = await fetch(checked.url.toString(), {
      headers: { Authorization: this.token },
    });
    if (!res.ok) return { supported: false, items: [], reason: `HTTP ${res.status}` };
    const data = await res.json().catch(() => null);
    const items = Array.isArray((data as any)?.items) ? (data as any).items : Array.isArray(data) ? data : [];
    return { supported: true, items };
  }

  async deleteExternal(objectPathOrUrl: string): Promise<{ supported: boolean; deleted: boolean; reason?: string }> {
    const deleteUrl = this.resolveEndpoint(this.deleteEndpoint);
    if (!deleteUrl) {
      return { supported: false, deleted: false, reason: 'STORAGE_DELETE_ENDPOINT 待配置，仅执行 D1 软删除。' };
    }
    if (!this.token) {
      return { supported: false, deleted: false, reason: 'STORAGE_API_TOKEN 未配置' };
    }
    const target = `${deleteUrl}${deleteUrl.includes('?') ? '&' : '?'}path=${encodeURIComponent(objectPathOrUrl)}`;
    const checked = validateExternalHttpsUrl(target, this.allowedHosts);
    if (!checked.ok) return { supported: false, deleted: false, reason: checked.reason };
    const res = await fetch(checked.url.toString(), {
      method: 'DELETE',
      headers: { Authorization: this.token },
    });
    return { supported: true, deleted: res.ok, reason: res.ok ? undefined : `HTTP ${res.status}` };
  }

  async testConnection() {
    const uploadUrl = this.resolveEndpoint(this.uploadEndpoint);
    if (!uploadUrl) {
      return {
        ok: false,
        errorCode: 'PENDING_API_CONFIG' as const,
        message: '待配置：请补充 STORAGE_API_BASE_URL 与 STORAGE_UPLOAD_ENDPOINT 后再进行连接测试。',
      };
    }
    return {
      ok: Boolean(this.token),
      errorCode: this.token ? undefined : ('TOKEN_MISSING' as const),
      message: this.token ? '已配置通用适配器端点，请通过实际上传验证接口协议。' : 'STORAGE_API_TOKEN 未配置。',
    };
  }

  getCapabilities(): StorageStatusDTO['capabilities'] {
    return {
      uploadImage: Boolean(this.resolveEndpoint(this.uploadEndpoint)),
      uploadVideo: Boolean(this.resolveEndpoint(this.uploadEndpoint)),
      uploadMultiple: Boolean(this.resolveEndpoint(this.uploadEndpoint)),
      listFiles: this.resolveEndpoint(this.listEndpoint) ? 'external_api' : 'pending_config',
      deleteExternalFile: Boolean(this.resolveEndpoint(this.deleteEndpoint)),
      manualUrlRegister: true,
    };
  }

  getPendingEndpoints(): string[] {
    const pending: string[] = [];
    if (!this.resolveEndpoint(this.uploadEndpoint)) pending.push('STORAGE_UPLOAD_ENDPOINT');
    if (!this.resolveEndpoint(this.deleteEndpoint)) pending.push('STORAGE_DELETE_ENDPOINT');
    if (!this.resolveEndpoint(this.listEndpoint)) pending.push('STORAGE_LIST_ENDPOINT');
    return pending;
  }
}
