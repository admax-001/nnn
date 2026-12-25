export interface ApiErrorBody {
  code: string;
  message: string;
  details?: unknown;
}

export interface ApiResponse<T = unknown> {
  success: boolean;
  data: T | null;
  error: ApiErrorBody | null;
  requestId: string;
}

export interface PaginatedResult<T> {
  items: T[];
  page: number;
  pageSize: number;
  total: number;
  totalPages: number;
}

export type RoleCode = 'super_admin' | 'admin' | 'editor' | 'reviewer' | 'user';

export type EventLifecycleStatus =
  | 'draft'
  | 'pending_review'
  | 'tracking'
  | 'verified'
  | 'published'
  | 'unpublished'
  | 'archived';

export type EventTruthStatus =
  | '持续发展中'
  | '已有官方回应'
  | '多方说法不一致'
  | '部分信息已核实'
  | '暂无可靠证据'
  | '事件已基本明朗';

export type EvidenceStatus =
  | 'pending'
  | 'verified'
  | 'disputed'
  | 'rejected'
  | 'unavailable';

export type AnalysisModuleType =
  | 'official_policy'
  | 'commercial_interest'
  | 'public_justice'
  | 'rumor_inference';

export type StorageErrorCode =
  | 'TOKEN_MISSING'
  | 'TOKEN_INVALID'
  | 'API_URL_INVALID'
  | 'NETWORK_ERROR'
  | 'UNSUPPORTED_FILE_TYPE'
  | 'FILE_TOO_LARGE'
  | 'IMGBED_RESPONSE_INVALID'
  | 'PENDING_API_CONFIG';

export interface AuthUserDTO {
  id: number;
  username: string;
  email: string | null;
  displayName: string;
  avatarUrl: string;
  bio: string;
  status: 'active' | 'banned' | 'deleted';
  roles: RoleCode[];
  permissions: string[];
  createdAt: string;
}

export interface StorageObjectDTO {
  id: string;
  providerKey: string;
  externalUrl: string;
  objectPath: string;
  fileName: string;
  mimeType: string;
  sizeBytes: number;
  fileHash: string;
  purpose: string;
  accessLevel: 'public' | 'private';
  eventId: number | null;
  uploaderId: number | null;
  status: 'active' | 'deleted' | 'failed';
  createdAt: string;
}

export interface StorageStatusDTO {
  providerKey: string;
  providerName: string;
  strategy: string;
  apiUrl: string;
  baseUrl: string;
  connectionStatus: 'connected' | 'untested' | 'error' | 'pending_config';
  tokenConfigured: boolean;
  lastUploadAt: string | null;
  totalUploads: number;
  imageUploads: number;
  videoUploads: number;
  failedUploads: number;
  totalBytes: number;
  lastError: string | null;
  capabilities: {
    uploadImage: boolean;
    uploadVideo: boolean;
    uploadMultiple: boolean;
    listFiles: 'd1_metadata' | 'external_api' | 'pending_config';
    deleteExternalFile: boolean;
    manualUrlRegister: boolean;
  };
  limits: {
    maxImageBytes: number;
    maxVideoBytes: number;
  };
  pendingConfigEndpoints: string[];
}

export interface DashboardStatsDTO {
  rangeDays: number;
  events: {
    total: number;
    todayNew: number;
    pendingReview: number;
    tracking: number;
    verified: number;
  };
  analysis: {
    pendingJobs: number;
    publishedReports: number;
    failedJobs: number;
  };
  users: {
    total: number;
    todayNew: number;
    banned: number;
  };
  storage: {
    totalBytes: number;
    todayUploads: number;
    totalFiles: number;
  };
  api: {
    totalCalls: number;
    errorCount: number;
    avgLatencyMs: number;
  };
  recentErrors: Array<{
    id: number;
    level: string;
    path: string;
    code: string;
    message: string;
    requestId: string;
    createdAt: string;
  }>;
  trends: Array<{
    date: string;
    events: number;
    apiCalls: number;
    uploads: number;
  }>;
}
