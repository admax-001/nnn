-- Add lifecycle fields without rewriting any existing post records.
ALTER TABLE posts ADD COLUMN deleted_at TEXT;
ALTER TABLE posts ADD COLUMN scheduled_at TEXT;
CREATE INDEX IF NOT EXISTS idx_posts_deleted_updated ON posts(deleted_at, updated_at DESC);
CREATE INDEX IF NOT EXISTS idx_posts_scheduled ON posts(scheduled_at) WHERE scheduled_at IS NOT NULL;
