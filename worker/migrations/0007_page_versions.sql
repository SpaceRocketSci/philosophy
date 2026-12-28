CREATE TABLE IF NOT EXISTS page_versions (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  page_id INTEGER,
  user_id INTEGER NOT NULL,
  draft_key TEXT NOT NULL DEFAULT '',
  page_title TEXT NOT NULL DEFAULT '',
  source TEXT NOT NULL DEFAULT 'draft' CHECK(source IN ('draft','saved')),
  snapshot TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS page_versions_page_idx ON page_versions(page_id,created_at DESC,id DESC);
CREATE INDEX IF NOT EXISTS page_versions_draft_idx ON page_versions(user_id,draft_key,created_at DESC,id DESC);
