import type { StorageErrorCode, StorageStatusDTO } from '../../shared/types';

export class StorageAdapterError extends Error {
  code: StorageErrorCode;
  httpStatus: number;

  constructor(code: StorageErrorCode, message: string, httpStatus = 400) {
    super(message);
    this.name = 'StorageAdapterError';
    this.code = code;
    this.httpStatus = httpStatus;
  }
}

export interface UploadFileInput {
  file: File;
  kind: 'image' | 'video' | 'any';
  purpose?: string;
}

export interface UploadFileResult {
  externalUrl: string;
  objectPath: string;
  fileName: string;
  mimeType: string;
  sizeBytes: number;
  providerKey: string;
}

export interface StorageProviderAdapter {
  readonly providerKey: string;
  readonly providerName: string;
  readonly strategy: string;
  upload(input: UploadFileInput): Promise<UploadFileResult>;
  listExternal?(limit?: number): Promise<{ supported: boolean; items: unknown[]; reason?: string }>;
  deleteExternal?(objectPathOrUrl: string): Promise<{ supported: boolean; deleted: boolean; reason?: string }>;
  testConnection(): Promise<{ ok: boolean; testUrl?: string; message: string; errorCode?: StorageErrorCode }>;
  getCapabilities(): StorageStatusDTO['capabilities'];
  getPendingEndpoints(): string[];
}
