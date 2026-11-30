export default `
CREATE TABLE IF NOT EXISTS user_engagement (
  id                TEXT PRIMARY KEY,
  user_id           TEXT NOT NULL,
  cohort            TEXT NOT NULL DEFAULT 'new',
  first_seen        TEXT NOT NULL,
  last_seen         TEXT NOT NULL,
  days_since_first  INTEGER NOT NULL DEFAULT 0,
  days_since_last   INTEGER NOT NULL DEFAULT 0,
  session_count     INTEGER NOT NULL DEFAULT 0,
  feature_count     INTEGER NOT NULL DEFAULT 0,
  ai_operations     INTEGER NOT NULL DEFAULT 0,
  subscription_type TEXT,
  is_active         INTEGER NOT NULL DEFAULT 1 CHECK (is_active IN (0, 1)),
  created_at        TEXT NOT NULL,
  updated_at        TEXT NOT NULL,
  deleted_at        TEXT
);
CREATE INDEX IF NOT EXISTS idx_userengagement_user ON user_engagement(user_id, deleted_at);
`