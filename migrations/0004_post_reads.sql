CREATE TABLE IF NOT EXISTS post_reads (
  post_slug TEXT NOT NULL,
  ip_hash TEXT NOT NULL,
  date TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  PRIMARY KEY (post_slug, ip_hash, date)
);
CREATE INDEX IF NOT EXISTS idx_post_reads_date ON post_reads(date);
