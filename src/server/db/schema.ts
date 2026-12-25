import { sqliteTable, integer, text, primaryKey } from 'drizzle-orm/sqlite-core';

export const users = sqliteTable('users', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  username: text('username').notNull().unique(),
  email: text('email').unique(),
  passwordHash: text('password_hash').notNull(),
  displayName: text('display_name').notNull().default(''),
  avatarUrl: text('avatar_url').notNull().default(''),
  bio: text('bio').notNull().default(''),
  status: text('status').notNull().default('active'),
  banReason: text('ban_reason').notNull().default(''),
  legacyAdminId: integer('legacy_admin_id').unique(),
  lastLoginAt: text('last_login_at'),
  deletedAt: text('deleted_at'),
  createdAt: text('created_at').notNull(),
  updatedAt: text('updated_at').notNull(),
});

export const roles = sqliteTable('roles', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  code: text('code').notNull().unique(),
  name: text('name').notNull(),
  description: text('description').notNull().default(''),
  isSystem: integer('is_system').notNull().default(0),
});

export const permissions = sqliteTable('permissions', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  code: text('code').notNull().unique(),
  name: text('name').notNull(),
  module: text('module').notNull(),
});

export const userRoles = sqliteTable(
  'user_roles',
  {
    userId: integer('user_id').notNull(),
    roleId: integer('role_id').notNull(),
  },
  t => [primaryKey({ columns: [t.userId, t.roleId] })]
);

export const eventCategories = sqliteTable('event_categories', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  slug: text('slug').notNull().unique(),
  name: text('name').notNull().unique(),
  description: text('description').notNull().default(''),
  sortOrder: integer('sort_order').notNull().default(0),
  enabled: integer('enabled').notNull().default(1),
});

export const events = sqliteTable('events', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  slug: text('slug').notNull().unique(),
  title: text('title').notNull(),
  summary: text('summary').notNull().default(''),
  overviewMd: text('overview_md').notNull().default(''),
  coverUrl: text('cover_url').notNull().default(''),
  categoryId: integer('category_id'),
  lifecycleStatus: text('lifecycle_status').notNull().default('draft'),
  truthStatus: text('truth_status').notNull().default('持续发展中'),
  isPinned: integer('is_pinned').notNull().default(0),
  isRecommended: integer('is_recommended').notNull().default(0),
  isHotGossip: integer('is_hot_gossip').notNull().default(0),
  heatScore: integer('heat_score').notNull().default(50),
  completenessScore: integer('completeness_score').notNull().default(20),
  sourceCount: integer('source_count').notNull().default(0),
  followCount: integer('follow_count').notNull().default(0),
  commentCount: integer('comment_count').notNull().default(0),
  firstPublicAt: text('first_public_at'),
  publishedAt: text('published_at'),
  authorId: integer('author_id'),
  deletedAt: text('deleted_at'),
  createdAt: text('created_at').notNull(),
  updatedAt: text('updated_at').notNull(),
});

export const eventTimeline = sqliteTable('event_timeline', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  eventId: integer('event_id').notNull(),
  stageLabel: text('stage_label').notNull(),
  description: text('description').notNull().default(''),
  timeKind: text('time_kind').notNull().default('unknown'),
  occurredAt: text('occurred_at'),
  publicPublishedAt: text('public_published_at'),
  collectedAt: text('collected_at').notNull(),
  verifiedAt: text('verified_at'),
  credibility: text('credibility').notNull().default('pending'),
  sourceId: integer('source_id'),
  evidenceId: integer('evidence_id'),
  sortOrder: integer('sort_order').notNull().default(0),
  revisionReason: text('revision_reason').notNull().default(''),
  deletedAt: text('deleted_at'),
});

export const sources = sqliteTable('sources', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  name: text('name').notNull(),
  url: text('url').notNull().default(''),
  domain: text('domain').notNull().default(''),
  sourceType: text('source_type').notNull().default('media'),
  summary: text('summary').notNull().default(''),
  isIndependent: integer('is_independent').notNull().default(1),
  independentGroup: text('independent_group').notNull().default(''),
  repostOfSourceId: integer('repost_of_source_id'),
  credibilityLevel: text('credibility_level').notNull().default('medium'),
  publishedAt: text('published_at'),
  collectedAt: text('collected_at').notNull(),
  verifiedAt: text('verified_at'),
  deletedAt: text('deleted_at'),
});

export const evidence = sqliteTable('evidence', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  eventId: integer('event_id'),
  title: text('title').notNull(),
  description: text('description').notNull().default(''),
  evidenceType: text('evidence_type').notNull().default('document'),
  mediaUrl: text('media_url').notNull().default(''),
  storageObjectId: text('storage_object_id'),
  status: text('status').notNull().default('pending'),
  reviewerId: integer('reviewer_id'),
  reviewNote: text('review_note').notNull().default(''),
  reviewedAt: text('reviewed_at'),
  deletedAt: text('deleted_at'),
});

export const claims = sqliteTable('claims', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  eventId: integer('event_id'),
  claimText: text('claim_text').notNull(),
  verdict: text('verdict').notNull().default('unverified'),
  analysisSummary: text('analysis_summary').notNull().default(''),
  conclusion: text('conclusion').notNull().default(''),
  reviewerId: integer('reviewer_id'),
  reviewedAt: text('reviewed_at'),
  deletedAt: text('deleted_at'),
});

export const storageObjects = sqliteTable('storage_objects', {
  id: text('id').primaryKey(),
  providerKey: text('provider_key').notNull(),
  externalUrl: text('external_url').notNull(),
  objectPath: text('object_path').notNull().default(''),
  fileName: text('file_name').notNull(),
  mimeType: text('mime_type').notNull().default('application/octet-stream'),
  sizeBytes: integer('size_bytes').notNull().default(0),
  fileHash: text('file_hash').notNull().default(''),
  purpose: text('purpose').notNull().default('general'),
  accessLevel: text('access_level').notNull().default('public'),
  eventId: integer('event_id'),
  uploaderId: integer('uploader_id'),
  status: text('status').notNull().default('active'),
  deletedAt: text('deleted_at'),
  createdAt: text('created_at').notNull(),
});

export const storageProviders = sqliteTable('storage_providers', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  providerKey: text('provider_key').notNull().unique(),
  name: text('name').notNull(),
  strategy: text('strategy').notNull(),
  baseUrl: text('base_url').notNull().default(''),
  apiUrl: text('api_url').notNull().default(''),
  connectionStatus: text('connection_status').notNull().default('untested'),
  isDefault: integer('is_default').notNull().default(0),
  lastTestAt: text('last_test_at'),
  lastError: text('last_error').notNull().default(''),
});

export const analysisJobs = sqliteTable('analysis_jobs', {
  id: text('id').primaryKey(),
  idempotencyKey: text('idempotency_key').unique(),
  eventId: integer('event_id'),
  submittedBy: integer('submitted_by'),
  jobType: text('job_type').notNull().default('full_analysis'),
  inputMode: text('input_mode').notNull().default('text'),
  inputRef: text('input_ref').notNull().default(''),
  promptVersion: text('prompt_version').notNull().default('v1.0'),
  modelName: text('model_name').notNull().default('gemini-or-workers-ai'),
  status: text('status').notNull().default('queued'),
  progress: integer('progress').notNull().default(0),
  currentStage: text('current_stage').notNull().default('queued'),
  retryCount: integer('retry_count').notNull().default(0),
  errorCode: text('error_code').notNull().default(''),
  errorMessage: text('error_message').notNull().default(''),
  createdAt: text('created_at').notNull(),
  updatedAt: text('updated_at').notNull(),
});

export const analysisReports = sqliteTable('analysis_reports', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  jobId: text('job_id'),
  eventId: integer('event_id'),
  title: text('title').notNull(),
  summary: text('summary').notNull().default(''),
  overallVerdict: text('overall_verdict').notNull().default(''),
  authScore: integer('auth_score').notNull().default(0),
  timeScore: integer('time_score').notNull().default(0),
  accScore: integer('acc_score').notNull().default(0),
  publishStatus: text('publish_status').notNull().default('draft'),
  reviewerId: integer('reviewer_id'),
  publishedAt: text('published_at'),
  deletedAt: text('deleted_at'),
});

export const analysisSections = sqliteTable('analysis_sections', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  reportId: integer('report_id').notNull(),
  moduleType: text('module_type').notNull(),
  title: text('title').notNull(),
  contentMd: text('content_md').notNull().default(''),
  keyPointsText: text('key_points_text').notNull().default(''),
  evidenceGapNote: text('evidence_gap_note').notNull().default(''),
  isSpeculation: integer('is_speculation').notNull().default(0),
  reviewStatus: text('review_status').notNull().default('draft'),
  updatedBy: integer('updated_by'),
  updatedAt: text('updated_at').notNull(),
});

export const adminAuditLogs = sqliteTable('admin_audit_logs', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  actorId: integer('actor_id'),
  actorName: text('actor_name').notNull().default(''),
  action: text('action').notNull(),
  targetType: text('target_type').notNull(),
  targetId: text('target_id').notNull().default(''),
  beforeSummary: text('before_summary').notNull().default(''),
  afterSummary: text('after_summary').notNull().default(''),
  requestId: text('request_id').notNull().default(''),
  resultStatus: text('result_status').notNull(),
  createdAt: text('created_at').notNull(),
});

export const systemSettings = sqliteTable('system_settings', {
  settingKey: text('setting_key').primaryKey(),
  settingGroup: text('setting_group').notNull().default('general'),
  settingValue: text('setting_value').notNull().default(''),
  description: text('description').notNull().default(''),
  isPublic: integer('is_public').notNull().default(0),
  updatedAt: text('updated_at').notNull(),
});
