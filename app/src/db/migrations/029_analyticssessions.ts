export default `
CREATE TABLE IF NOT EXISTS analytics_sessions (
  id                TEXT PRIMARY KEY,
  user_id           TEXT,
  start_timestamp   TEXT NOT NULL,
  end_timestamp     TEXT,
  duration_seconds  INTEGER NOT NULL DEFAULT 0,
  features_used     TEXT NOT NULL DEFAULT '[]',
  screen_views      INTEGER NOT NULL DEFAULT 0,
  actions_count     INTEGER NOT NULL DEFAULT 0,
  created_at        TEXT NOT NULL,
  updated_at        TEXT NOT NULL,
  deleted_at        TEXT
);
CREATE INDEX IF NOT EXISTS idx_analyticssessions_user ON analytics_sessions(user_id, deleted_at);
`