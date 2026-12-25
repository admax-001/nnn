import type { AuthUserDTO } from '../shared/types';
import type { D1Like } from './db/client';

export interface KVNamespaceLike {
  get(key: string, type?: 'text' | 'json'): Promise<any>;
  put(key: string, value: string, options?: { expirationTtl?: number }): Promise<void>;
  delete(key: string): Promise<void>;
}

export interface QueueLike {
  send(message: unknown, options?: { delaySeconds?: number }): Promise<void>;
}

export interface WorkersAILike {
  run(model: string, input: Record<string, unknown>): Promise<any>;
}

export interface PeanutEnv {
  DB: D1Like;
  CACHE_KV?: KVNamespaceLike;
  ANALYSIS_QUEUE?: QueueLike;
  AI?: WorkersAILike;
  ASSETS?: { fetch(request: Request): Promise<Response> };

  // Auth & security secrets (never exposed to browser)
  ADMIN_SESSION_SECRET?: string;
  ADMIN_BOOTSTRAP_TOKEN?: string;
  TURNSTILE_SECRET_KEY?: string;
  CORS_ALLOWED_ORIGINS?: string;

  // External imgbed storage config (non-secret vars + secret token)
  IMAGE_UPLOAD_STRATEGY?: string;
  IMG_API_URL?: string;
  IMG_BASE_URL?: string;
  IMG_API_TOKEN?: string;
  MAX_IMAGE_SIZE_MB?: string;
  MAX_VIDEO_SIZE_MB?: string;

  // Custom external storage provider config (pending confirmation unless set)
  STORAGE_BASE_URL?: string;
  STORAGE_API_BASE_URL?: string;
  STORAGE_API_TOKEN?: string;
  STORAGE_PUBLIC_BASE_URL?: string;
  STORAGE_UPLOAD_ENDPOINT?: string;
  STORAGE_DELETE_ENDPOINT?: string;
  STORAGE_LIST_ENDPOINT?: string;
  STORAGE_MAX_FILE_SIZE?: string;
  STORAGE_ALLOWED_HOSTS?: string;

  // Optional AI analysis
  GEMINI_API_KEY?: string;
  GOOGLE_API_KEY?: string;
  CF_AI_MODEL?: string;

  // Legacy compatibility
  GITHUB_TOKEN?: string;
  GITHUB_OWNER?: string;
  GITHUB_REPO?: string;
  CLOUDFLARE_PAGES_DEPLOY_HOOK?: string;
  OPENROUTER_API_KEY?: string;
  OPENROUTER_MODEL?: string;
  EDITOR_PASSWORD?: string;
  EDITOR_SESSION_SECRET?: string;
}

export interface PeanutVariables {
  requestId: string;
  user: AuthUserDTO | null;
  startedAt: number;
}

export type PeanutHonoEnv = {
  Bindings: PeanutEnv;
  Variables: PeanutVariables;
};
