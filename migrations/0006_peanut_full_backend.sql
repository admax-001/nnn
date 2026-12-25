-- 花生 Peanut 全栈后端完整 D1 Schema Migration (0006)
-- 保留现有 legacy 表（admin_users, posts, categories, tags, comments, content_analyses 等）以确保零中断兼容。
-- 仅保存非敏感配置与元数据，绝不写入明文 Token 或默认弱密码。

PRAGMA foreign_keys = ON;

-- 1. 用户与 RBAC 权限系统
CREATE TABLE IF NOT EXISTS users (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  username TEXT NOT NULL UNIQUE,
  email TEXT UNIQUE,
  password_hash TEXT NOT NULL,
  display_name TEXT NOT NULL DEFAULT '',
  avatar_url TEXT NOT NULL DEFAULT '',
  bio TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'banned', 'deleted')),
  ban_reason TEXT NOT NULL DEFAULT '',
  legacy_admin_id INTEGER UNIQUE,
  last_login_at TEXT,
  deleted_at TEXT,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);
CREATE INDEX IF NOT EXISTS idx_users_status ON users(status, created_at DESC);

CREATE TABLE IF NOT EXISTS user_sessions (
  id TEXT PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  token_hash TEXT NOT NULL UNIQUE,
  refresh_hash TEXT UNIQUE,
  ip_hash TEXT NOT NULL DEFAULT '',
  user_agent TEXT NOT NULL DEFAULT '',
  expires_at TEXT NOT NULL,
  revoked_at TEXT,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);
CREATE INDEX IF NOT EXISTS idx_user_sessions_user ON user_sessions(user_id, expires_at DESC);

CREATE TABLE IF NOT EXISTS roles (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  code TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  is_system INTEGER NOT NULL DEFAULT 0 CHECK (is_system IN (0, 1)),
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);

CREATE TABLE IF NOT EXISTS permissions (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  code TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  module TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);

CREATE TABLE IF NOT EXISTS user_roles (
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  role_id INTEGER NOT NULL REFERENCES roles(id) ON DELETE CASCADE,
  assigned_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  PRIMARY KEY (user_id, role_id)
);

CREATE TABLE IF NOT EXISTS role_permissions (
  role_id INTEGER NOT NULL REFERENCES roles(id) ON DELETE CASCADE,
  permission_id INTEGER NOT NULL REFERENCES permissions(id) ON DELETE CASCADE,
  PRIMARY KEY (role_id, permission_id)
);

-- 2. 事件管理
CREATE TABLE IF NOT EXISTS event_categories (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  slug TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL UNIQUE,
  description TEXT NOT NULL DEFAULT '',
  sort_order INTEGER NOT NULL DEFAULT 0,
  enabled INTEGER NOT NULL DEFAULT 1 CHECK (enabled IN (0, 1)),
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);

CREATE TABLE IF NOT EXISTS event_tags (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  slug TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL UNIQUE,
  description TEXT NOT NULL DEFAULT '',
  usage_count INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);

CREATE TABLE IF NOT EXISTS events (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  slug TEXT NOT NULL UNIQUE,
  title TEXT NOT NULL,
  summary TEXT NOT NULL DEFAULT '',
  overview_md TEXT NOT NULL DEFAULT '',
  cover_url TEXT NOT NULL DEFAULT '',
  category_id INTEGER REFERENCES event_categories(id) ON DELETE SET NULL,
  lifecycle_status TEXT NOT NULL DEFAULT 'draft'
    CHECK (lifecycle_status IN ('draft', 'pending_review', 'tracking', 'verified', 'published', 'unpublished', 'archived')),
  truth_status TEXT NOT NULL DEFAULT '持续发展中',
  is_pinned INTEGER NOT NULL DEFAULT 0 CHECK (is_pinned IN (0, 1)),
  is_recommended INTEGER NOT NULL DEFAULT 0 CHECK (is_recommended IN (0, 1)),
  is_hot_gossip INTEGER NOT NULL DEFAULT 0 CHECK (is_hot_gossip IN (0, 1)),
  heat_score INTEGER NOT NULL DEFAULT 50 CHECK (heat_score >= 0 AND heat_score <= 100),
  completeness_score INTEGER NOT NULL DEFAULT 20 CHECK (completeness_score >= 0 AND completeness_score <= 100),
  source_count INTEGER NOT NULL DEFAULT 0,
  follow_count INTEGER NOT NULL DEFAULT 0,
  comment_count INTEGER NOT NULL DEFAULT 0,
  merged_into_event_id INTEGER REFERENCES events(id) ON DELETE SET NULL,
  first_public_at TEXT,
  last_verified_at TEXT,
  published_at TEXT,
  author_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
  deleted_at TEXT,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);
CREATE INDEX IF NOT EXISTS idx_events_status_pub ON events(lifecycle_status, is_pinned DESC, updated_at DESC);
CREATE INDEX IF NOT EXISTS idx_events_cat ON events(category_id, lifecycle_status);
CREATE INDEX IF NOT EXISTS idx_events_deleted ON events(deleted_at);

CREATE TABLE IF NOT EXISTS event_tag_relations (
  event_id INTEGER NOT NULL REFERENCES events(id) ON DELETE CASCADE,
  tag_id INTEGER NOT NULL REFERENCES event_tags(id) ON DELETE CASCADE,
  PRIMARY KEY (event_id, tag_id)
);

CREATE TABLE IF NOT EXISTS event_relations (
  event_id INTEGER NOT NULL REFERENCES events(id) ON DELETE CASCADE,
  related_event_id INTEGER NOT NULL REFERENCES events(id) ON DELETE CASCADE,
  relation_type TEXT NOT NULL DEFAULT 'related' CHECK (relation_type IN ('related', 'followup', 'duplicate', 'merged')),
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  PRIMARY KEY (event_id, related_event_id)
);

CREATE TABLE IF NOT EXISTS event_versions (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  event_id INTEGER NOT NULL REFERENCES events(id) ON DELETE CASCADE,
  version_no INTEGER NOT NULL,
  title TEXT NOT NULL,
  summary TEXT NOT NULL DEFAULT '',
  overview_md TEXT NOT NULL DEFAULT '',
  lifecycle_status TEXT NOT NULL,
  truth_status TEXT NOT NULL,
  change_note TEXT NOT NULL DEFAULT '',
  editor_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  UNIQUE(event_id, version_no)
);

-- 3. 信息来源（独立性去重）
CREATE TABLE IF NOT EXISTS sources (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL,
  url TEXT NOT NULL DEFAULT '',
  domain TEXT NOT NULL DEFAULT '',
  source_type TEXT NOT NULL DEFAULT 'media'
    CHECK (source_type IN ('official', 'party', 'media', 'third_party', 'social', 'anonymous', 'ai_inference')),
  summary TEXT NOT NULL DEFAULT '',
  is_independent INTEGER NOT NULL DEFAULT 1 CHECK (is_independent IN (0, 1)),
  independent_group TEXT NOT NULL DEFAULT '',
  repost_of_source_id INTEGER REFERENCES sources(id) ON DELETE SET NULL,
  credibility_level TEXT NOT NULL DEFAULT 'medium' CHECK (credibility_level IN ('high', 'medium', 'low', 'unknown')),
  published_at TEXT,
  collected_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  verified_at TEXT,
  deleted_at TEXT,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);
CREATE INDEX IF NOT EXISTS idx_sources_group ON sources(independent_group);
CREATE INDEX IF NOT EXISTS idx_sources_type ON sources(source_type, deleted_at);

CREATE TABLE IF NOT EXISTS source_snapshots (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  source_id INTEGER NOT NULL REFERENCES sources(id) ON DELETE CASCADE,
  title_snapshot TEXT NOT NULL DEFAULT '',
  excerpt_snapshot TEXT NOT NULL DEFAULT '',
  content_hash TEXT NOT NULL DEFAULT '',
  http_status INTEGER,
  captured_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);

CREATE TABLE IF NOT EXISTS source_relations (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  source_id INTEGER NOT NULL REFERENCES sources(id) ON DELETE CASCADE,
  target_type TEXT NOT NULL CHECK (target_type IN ('event', 'timeline', 'evidence', 'claim', 'content')),
  target_id INTEGER NOT NULL,
  relation_note TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  UNIQUE(source_id, target_type, target_id)
);

-- 4. 证据管理
CREATE TABLE IF NOT EXISTS evidence (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  event_id INTEGER REFERENCES events(id) ON DELETE SET NULL,
  title TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  evidence_type TEXT NOT NULL DEFAULT 'document'
    CHECK (evidence_type IN ('image', 'video', 'document', 'screenshot', 'link', 'official_notice', 'text')),
  media_url TEXT NOT NULL DEFAULT '',
  storage_object_id TEXT,
  status TEXT NOT NULL DEFAULT 'pending'
    CHECK (status IN ('pending', 'verified', 'disputed', 'rejected', 'unavailable')),
  reviewer_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
  review_note TEXT NOT NULL DEFAULT '',
  reviewed_at TEXT,
  deleted_at TEXT,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);
CREATE INDEX IF NOT EXISTS idx_evidence_event ON evidence(event_id, status);

CREATE TABLE IF NOT EXISTS evidence_sources (
  evidence_id INTEGER NOT NULL REFERENCES evidence(id) ON DELETE CASCADE,
  source_id INTEGER NOT NULL REFERENCES sources(id) ON DELETE CASCADE,
  PRIMARY KEY (evidence_id, source_id)
);

CREATE TABLE IF NOT EXISTS evidence_relations (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  evidence_id INTEGER NOT NULL REFERENCES evidence(id) ON DELETE CASCADE,
  target_type TEXT NOT NULL CHECK (target_type IN ('event', 'timeline', 'claim', 'content')),
  target_id INTEGER NOT NULL,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  UNIQUE(evidence_id, target_type, target_id)
);

-- 5. 事件时间轴（区分发生/发布/采集/核验时间）
CREATE TABLE IF NOT EXISTS event_timeline (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  event_id INTEGER NOT NULL REFERENCES events(id) ON DELETE CASCADE,
  stage_label TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  time_kind TEXT NOT NULL DEFAULT 'unknown'
    CHECK (time_kind IN ('occurred', 'published', 'media_reported', 'official_response', 'unknown')),
  occurred_at TEXT,
  public_published_at TEXT,
  collected_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  verified_at TEXT,
  credibility TEXT NOT NULL DEFAULT 'pending' CHECK (credibility IN ('high', 'medium', 'pending')),
  source_id INTEGER REFERENCES sources(id) ON DELETE SET NULL,
  evidence_id INTEGER REFERENCES evidence(id) ON DELETE SET NULL,
  sort_order INTEGER NOT NULL DEFAULT 0,
  revision_reason TEXT NOT NULL DEFAULT '',
  deleted_at TEXT,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);
CREATE INDEX IF NOT EXISTS idx_timeline_event_sort ON event_timeline(event_id, sort_order, occurred_at);

-- 6. 内容管理
CREATE TABLE IF NOT EXISTS contents (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  event_id INTEGER REFERENCES events(id) ON DELETE SET NULL,
  content_type TEXT NOT NULL DEFAULT 'article'
    CHECK (content_type IN ('article', 'image', 'video', 'joke', 'tip', 'comment', 'submission')),
  title TEXT NOT NULL,
  body_md TEXT NOT NULL DEFAULT '',
  summary TEXT NOT NULL DEFAULT '',
  external_url TEXT NOT NULL DEFAULT '',
  review_status TEXT NOT NULL DEFAULT 'pending' CHECK (review_status IN ('pending', 'approved', 'hidden', 'rejected')),
  author_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
  source_id INTEGER REFERENCES sources(id) ON DELETE SET NULL,
  reviewer_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
  review_note TEXT NOT NULL DEFAULT '',
  deleted_at TEXT,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);
CREATE INDEX IF NOT EXISTS idx_contents_type_status ON contents(content_type, review_status, created_at DESC);

CREATE TABLE IF NOT EXISTS content_versions (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  content_id INTEGER NOT NULL REFERENCES contents(id) ON DELETE CASCADE,
  version_no INTEGER NOT NULL,
  title TEXT NOT NULL,
  body_md TEXT NOT NULL DEFAULT '',
  editor_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  UNIQUE(content_id, version_no)
);

CREATE TABLE IF NOT EXISTS content_media (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  content_id INTEGER NOT NULL REFERENCES contents(id) ON DELETE CASCADE,
  storage_object_id TEXT,
  media_type TEXT NOT NULL CHECK (media_type IN ('image', 'video', 'audio', 'document')),
  url TEXT NOT NULL,
  poster_url TEXT NOT NULL DEFAULT '',
  sort_order INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);

CREATE TABLE IF NOT EXISTS content_sources (
  content_id INTEGER NOT NULL REFERENCES contents(id) ON DELETE CASCADE,
  source_id INTEGER NOT NULL REFERENCES sources(id) ON DELETE CASCADE,
  PRIMARY KEY (content_id, source_id)
);

-- 7. 自建外部存储管理（不存明文 Token，不存文件二进制）
CREATE TABLE IF NOT EXISTS storage_providers (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  provider_key TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  strategy TEXT NOT NULL,
  base_url TEXT NOT NULL DEFAULT '',
  api_url TEXT NOT NULL DEFAULT '',
  connection_status TEXT NOT NULL DEFAULT 'untested'
    CHECK (connection_status IN ('connected', 'untested', 'error', 'pending_config')),
  is_default INTEGER NOT NULL DEFAULT 0 CHECK (is_default IN (0, 1)),
  last_test_at TEXT,
  last_error TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);

CREATE TABLE IF NOT EXISTS storage_objects (
  id TEXT PRIMARY KEY,
  provider_key TEXT NOT NULL,
  external_url TEXT NOT NULL,
  object_path TEXT NOT NULL DEFAULT '',
  file_name TEXT NOT NULL,
  mime_type TEXT NOT NULL DEFAULT 'application/octet-stream',
  size_bytes INTEGER NOT NULL DEFAULT 0 CHECK (size_bytes >= 0),
  file_hash TEXT NOT NULL DEFAULT '',
  purpose TEXT NOT NULL DEFAULT 'general',
  access_level TEXT NOT NULL DEFAULT 'public' CHECK (access_level IN ('public', 'private')),
  event_id INTEGER REFERENCES events(id) ON DELETE SET NULL,
  uploader_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'deleted', 'failed')),
  deleted_at TEXT,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);
CREATE INDEX IF NOT EXISTS idx_storage_objects_status ON storage_objects(status, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_storage_objects_event ON storage_objects(event_id);

CREATE TABLE IF NOT EXISTS storage_upload_tasks (
  id TEXT PRIMARY KEY,
  provider_key TEXT NOT NULL,
  file_name TEXT NOT NULL,
  mime_type TEXT NOT NULL DEFAULT '',
  expected_size INTEGER NOT NULL DEFAULT 0,
  purpose TEXT NOT NULL DEFAULT 'general',
  event_id INTEGER REFERENCES events(id) ON DELETE SET NULL,
  uploader_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
  status TEXT NOT NULL DEFAULT 'init' CHECK (status IN ('init', 'uploading', 'completed', 'aborted', 'failed')),
  storage_object_id TEXT REFERENCES storage_objects(id) ON DELETE SET NULL,
  error_code TEXT NOT NULL DEFAULT '',
  error_message TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);

CREATE TABLE IF NOT EXISTS storage_operation_logs (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  provider_key TEXT NOT NULL,
  operation TEXT NOT NULL,
  object_id TEXT,
  actor_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
  result_status TEXT NOT NULL CHECK (result_status IN ('success', 'failed')),
  error_code TEXT NOT NULL DEFAULT '',
  detail_summary TEXT NOT NULL DEFAULT '',
  request_id TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);
CREATE INDEX IF NOT EXISTS idx_storage_logs_created ON storage_operation_logs(created_at DESC);

-- 8. 说法核查
CREATE TABLE IF NOT EXISTS claims (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  event_id INTEGER REFERENCES events(id) ON DELETE CASCADE,
  claim_text TEXT NOT NULL,
  verdict TEXT NOT NULL DEFAULT 'unverified'
    CHECK (verdict IN ('supported', 'official_confirmed', 'partially_true', 'insufficient_evidence', 'conflicting', 'refuted', 'unverified')),
  analysis_summary TEXT NOT NULL DEFAULT '',
  conclusion TEXT NOT NULL DEFAULT '',
  reviewer_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
  reviewed_at TEXT,
  deleted_at TEXT,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);
CREATE INDEX IF NOT EXISTS idx_claims_event ON claims(event_id, verdict);

CREATE TABLE IF NOT EXISTS claim_evidence (
  claim_id INTEGER NOT NULL REFERENCES claims(id) ON DELETE CASCADE,
  evidence_id INTEGER NOT NULL REFERENCES evidence(id) ON DELETE CASCADE,
  stance TEXT NOT NULL DEFAULT 'neutral' CHECK (stance IN ('supports', 'refutes', 'context', 'neutral')),
  PRIMARY KEY (claim_id, evidence_id)
);

CREATE TABLE IF NOT EXISTS claim_reviews (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  claim_id INTEGER NOT NULL REFERENCES claims(id) ON DELETE CASCADE,
  reviewer_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
  previous_verdict TEXT NOT NULL DEFAULT '',
  new_verdict TEXT NOT NULL,
  reason TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);

CREATE TABLE IF NOT EXISTS verification_history (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  target_type TEXT NOT NULL CHECK (target_type IN ('event', 'claim', 'evidence')),
  target_id INTEGER NOT NULL,
  previous_status TEXT NOT NULL DEFAULT '',
  new_status TEXT NOT NULL,
  actor_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
  note TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);

-- 9. AI 分析与三+一报告管理
CREATE TABLE IF NOT EXISTS analysis_jobs (
  id TEXT PRIMARY KEY,
  idempotency_key TEXT UNIQUE,
  event_id INTEGER REFERENCES events(id) ON DELETE SET NULL,
  content_id INTEGER REFERENCES contents(id) ON DELETE SET NULL,
  submitted_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
  job_type TEXT NOT NULL DEFAULT 'full_analysis'
    CHECK (job_type IN ('full_analysis', 'video_analysis', 'image_ocr', 'audio_transcribe', 'summary', 'timeline_extract', 'report_generate')),
  input_mode TEXT NOT NULL DEFAULT 'text' CHECK (input_mode IN ('url', 'video', 'image', 'document', 'text')),
  input_ref TEXT NOT NULL DEFAULT '',
  prompt_version TEXT NOT NULL DEFAULT 'v1.0',
  model_name TEXT NOT NULL DEFAULT 'gemini-or-workers-ai',
  status TEXT NOT NULL DEFAULT 'queued'
    CHECK (status IN ('queued', 'running', 'completed', 'failed', 'cancelled', 'needs_config')),
  progress INTEGER NOT NULL DEFAULT 0 CHECK (progress >= 0 AND progress <= 100),
  current_stage TEXT NOT NULL DEFAULT 'queued',
  retry_count INTEGER NOT NULL DEFAULT 0,
  error_code TEXT NOT NULL DEFAULT '',
  error_message TEXT NOT NULL DEFAULT '',
  started_at TEXT,
  finished_at TEXT,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);
CREATE INDEX IF NOT EXISTS idx_analysis_jobs_status ON analysis_jobs(status, created_at DESC);

CREATE TABLE IF NOT EXISTS analysis_reports (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  job_id TEXT REFERENCES analysis_jobs(id) ON DELETE SET NULL,
  event_id INTEGER REFERENCES events(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  summary TEXT NOT NULL DEFAULT '',
  overall_verdict TEXT NOT NULL DEFAULT '',
  auth_score INTEGER NOT NULL DEFAULT 0,
  time_score INTEGER NOT NULL DEFAULT 0,
  acc_score INTEGER NOT NULL DEFAULT 0,
  publish_status TEXT NOT NULL DEFAULT 'draft' CHECK (publish_status IN ('draft', 'pending_review', 'published', 'archived')),
  reviewer_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
  published_at TEXT,
  deleted_at TEXT,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);
CREATE INDEX IF NOT EXISTS idx_analysis_reports_event ON analysis_reports(event_id, publish_status);

-- 三加一分析分模块独立存储（第四部分明确标记 is_speculation=1）
CREATE TABLE IF NOT EXISTS analysis_sections (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  report_id INTEGER NOT NULL REFERENCES analysis_reports(id) ON DELETE CASCADE,
  module_type TEXT NOT NULL
    CHECK (module_type IN ('official_policy', 'commercial_interest', 'public_justice', 'rumor_inference')),
  title TEXT NOT NULL,
  content_md TEXT NOT NULL DEFAULT '',
  key_points_text TEXT NOT NULL DEFAULT '',
  evidence_gap_note TEXT NOT NULL DEFAULT '',
  is_speculation INTEGER NOT NULL DEFAULT 0 CHECK (is_speculation IN (0, 1)),
  review_status TEXT NOT NULL DEFAULT 'draft' CHECK (review_status IN ('draft', 'pending_review', 'approved', 'rejected')),
  updated_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  UNIQUE(report_id, module_type)
);

CREATE TABLE IF NOT EXISTS analysis_versions (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  report_id INTEGER NOT NULL REFERENCES analysis_reports(id) ON DELETE CASCADE,
  version_no INTEGER NOT NULL,
  summary TEXT NOT NULL DEFAULT '',
  sections_snapshot TEXT NOT NULL DEFAULT '',
  editor_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  UNIQUE(report_id, version_no)
);

CREATE TABLE IF NOT EXISTS analysis_model_logs (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  job_id TEXT REFERENCES analysis_jobs(id) ON DELETE CASCADE,
  provider TEXT NOT NULL DEFAULT '',
  model_name TEXT NOT NULL DEFAULT '',
  prompt_version TEXT NOT NULL DEFAULT '',
  latency_ms INTEGER NOT NULL DEFAULT 0,
  status TEXT NOT NULL CHECK (status IN ('ok', 'error', 'skipped')),
  error_summary TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);

-- 10. 用户互动
CREATE TABLE IF NOT EXISTS peanut_comments (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  event_id INTEGER REFERENCES events(id) ON DELETE CASCADE,
  user_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
  author_name TEXT NOT NULL DEFAULT '花生用户',
  body TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'approved' CHECK (status IN ('pending', 'approved', 'hidden', 'deleted')),
  like_count INTEGER NOT NULL DEFAULT 0,
  deleted_at TEXT,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);
CREATE INDEX IF NOT EXISTS idx_peanut_comments_event ON peanut_comments(event_id, status, created_at DESC);

CREATE TABLE IF NOT EXISTS comment_reports (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  comment_id INTEGER NOT NULL REFERENCES peanut_comments(id) ON DELETE CASCADE,
  reporter_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
  reason TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'resolved', 'dismissed')),
  resolution_note TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);

CREATE TABLE IF NOT EXISTS favorites (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  target_type TEXT NOT NULL DEFAULT 'event' CHECK (target_type IN ('event', 'report')),
  target_id INTEGER NOT NULL,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  UNIQUE(user_id, target_type, target_id)
);

CREATE TABLE IF NOT EXISTS notifications (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  body TEXT NOT NULL DEFAULT '',
  target_type TEXT NOT NULL DEFAULT 'event',
  target_id TEXT NOT NULL DEFAULT '',
  is_read INTEGER NOT NULL DEFAULT 0 CHECK (is_read IN (0, 1)),
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);
CREATE INDEX IF NOT EXISTS idx_notifications_user ON notifications(user_id, is_read, created_at DESC);

-- 11. 后台审计日志、系统设置、API 用量与错误日志
CREATE TABLE IF NOT EXISTS admin_audit_logs (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  actor_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
  actor_name TEXT NOT NULL DEFAULT '',
  action TEXT NOT NULL,
  target_type TEXT NOT NULL,
  target_id TEXT NOT NULL DEFAULT '',
  before_summary TEXT NOT NULL DEFAULT '',
  after_summary TEXT NOT NULL DEFAULT '',
  request_id TEXT NOT NULL DEFAULT '',
  result_status TEXT NOT NULL CHECK (result_status IN ('success', 'failed')),
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);
CREATE INDEX IF NOT EXISTS idx_audit_logs_created ON admin_audit_logs(created_at DESC);

CREATE TABLE IF NOT EXISTS system_settings (
  setting_key TEXT PRIMARY KEY,
  setting_group TEXT NOT NULL DEFAULT 'general',
  setting_value TEXT NOT NULL DEFAULT '',
  description TEXT NOT NULL DEFAULT '',
  is_public INTEGER NOT NULL DEFAULT 0 CHECK (is_public IN (0, 1)),
  updated_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);

CREATE TABLE IF NOT EXISTS api_usage_logs (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  method TEXT NOT NULL,
  path TEXT NOT NULL,
  status_code INTEGER NOT NULL,
  latency_ms INTEGER NOT NULL DEFAULT 0,
  origin TEXT NOT NULL DEFAULT '',
  request_id TEXT NOT NULL DEFAULT '',
  user_id INTEGER,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);
CREATE INDEX IF NOT EXISTS idx_api_usage_created ON api_usage_logs(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_api_usage_path ON api_usage_logs(path, status_code);

CREATE TABLE IF NOT EXISTS system_error_logs (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  level TEXT NOT NULL DEFAULT 'error' CHECK (level IN ('warn', 'error', 'fatal')),
  path TEXT NOT NULL DEFAULT '',
  code TEXT NOT NULL DEFAULT '',
  message TEXT NOT NULL,
  request_id TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);
CREATE INDEX IF NOT EXISTS idx_system_errors_created ON system_error_logs(created_at DESC);

-- 初始化系统角色与权限（不含任何密码或密钥）
INSERT OR IGNORE INTO roles (code, name, description, is_system) VALUES
  ('super_admin', '超级管理员', '拥有系统全部管理与安全配置权限', 1),
  ('admin', '管理员', '管理事件、内容、证据、用户与存储', 1),
  ('editor', '编辑', '创建与编辑事件、内容和时间轴', 1),
  ('reviewer', '核查审核员', '审核证据、说法核查与三加一报告', 1),
  ('user', '普通用户', '浏览、收藏、评论与提交待分析内容', 1);

INSERT OR IGNORE INTO permissions (code, name, module) VALUES
  ('admin:access', '访问后台', 'admin'),
  ('events:read', '查看事件', 'events'),
  ('events:write', '编辑事件', 'events'),
  ('events:publish', '发布事件', 'events'),
  ('events:delete', '删除事件', 'events'),
  ('contents:write', '管理内容', 'contents'),
  ('sources:write', '管理来源', 'sources'),
  ('evidence:write', '管理证据', 'evidence'),
  ('claims:review', '审核核查', 'claims'),
  ('analysis:manage', '管理分析任务', 'analysis'),
  ('storage:upload', '上传文件', 'storage'),
  ('storage:manage', '管理存储', 'storage'),
  ('users:manage', '管理用户', 'users'),
  ('settings:manage', '管理系统设置', 'settings'),
  ('logs:read', '查看审计与 API 日志', 'logs');

-- 超级管理员与管理员默认绑定权限
INSERT OR IGNORE INTO role_permissions (role_id, permission_id)
SELECT r.id, p.id FROM roles r, permissions p WHERE r.code IN ('super_admin', 'admin');

INSERT OR IGNORE INTO role_permissions (role_id, permission_id)
SELECT r.id, p.id FROM roles r, permissions p
WHERE r.code = 'editor' AND p.code IN ('admin:access', 'events:read', 'events:write', 'contents:write', 'sources:write', 'evidence:write', 'storage:upload');

INSERT OR IGNORE INTO role_permissions (role_id, permission_id)
SELECT r.id, p.id FROM roles r, permissions p
WHERE r.code = 'reviewer' AND p.code IN ('admin:access', 'events:read', 'evidence:write', 'claims:review', 'analysis:manage');

INSERT OR IGNORE INTO role_permissions (role_id, permission_id)
SELECT r.id, p.id FROM roles r, permissions p
WHERE r.code = 'user' AND p.code IN ('events:read', 'storage:upload');

-- 初始化事件分类（与前端胶囊导航对齐）
INSERT OR IGNORE INTO event_categories (slug, name, description, sort_order) VALUES
  ('social', '社会', '公共事件、社会新闻与争议事件', 1),
  ('entertainment', '娱乐', '娱乐圈动态、网络红人与影视话题', 2),
  ('finance', '财经', '商业纠纷、企业动态、消费争议与市场热点', 3),
  ('livelihood', '民生', '消费者权益、劳动纠纷、教育医疗与公共服务', 4),
  ('tech', '科技', 'AI、互联网、科技公司与网络安全', 5),
  ('world', '国际', '国际热点、公共事件与海外新闻', 6);

-- 初始化非敏感存储服务元数据（Token 仅从 Worker Secret 读取）
INSERT OR IGNORE INTO storage_providers (provider_key, name, strategy, base_url, api_url, connection_status, is_default) VALUES
  ('imgbed-api', '花生外部图床服务', 'imgbed-api', 'https://tk.wyzshy.dpdns.org', 'https://tk.wyzshy.dpdns.org/upload', 'untested', 1),
  ('custom-storage', '自有存储通用适配器', 'custom-storage', 'https://tk.wyzshy.dpdns.org', '', 'pending_config', 0);

-- 初始化默认系统设置（均为非敏感参数）
INSERT OR IGNORE INTO system_settings (setting_key, setting_group, setting_value, description, is_public) VALUES
  ('site.name', 'general', '花生 Peanut', '网站名称', 1),
  ('site.tagline', 'general', '真实性优先于流量，证据优先于情绪，时间线优先于片面结论', '品牌理念', 1),
  ('feed.default_sort', 'recommend', 'recommended', '首页默认排序方式', 1),
  ('upload.max_image_mb', 'upload', '5', '图片上传大小上限 (MB)', 1),
  ('upload.max_video_mb', 'upload', '25', '视频上传大小上限 (MB)', 1),
  ('storage.allowed_hosts', 'storage', 'tk.wyzshy.dpdns.org', '允许的外部存储 HTTPS 域名白名单', 0),
  ('ai.default_prompt_version', 'ai', 'v1.0', '默认分析提示词版本', 0),
  ('cache.home_ttl_sec', 'cache', '120', '首页热点 KV 缓存 TTL 秒数', 0),
  ('auth.allow_registration', 'auth', 'true', '是否开放普通用户注册', 1),
  ('comment.default_status', 'comment', 'approved', '评论默认审核状态', 0),
  ('security.rate_limit_rpm', 'security', '120', '普通 API 每分钟限流阈值', 0),
  ('cron.cleanup_enabled', 'cron', 'true', '是否启用定时清理与统计汇总', 0);
