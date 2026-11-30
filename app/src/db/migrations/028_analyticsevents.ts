export default `
CREATE TABLE IF NOT EXISTS analytics_events (
  id                TEXT PRIMARY KEY,
  user_id           TEXT,
  session_id        TEXT,
  event_name        TEXT NOT NULL,
  feature_id        TEXT,
  timestamp         TEXT NOT NULL,
  metadata          TEXT,
  anonymized        INTEGER NOT NULL DEFAULT 1 CHECK (enabled IN (0, 1)),
  created_at        TEXT NOT NULL,
  updated_at        TEXT NOT NULL,
  deleted_at        TEXT
);
CREATE INDEX IF NOT EXISTS idx_analyticsevents_user ON analytics_events(user_id, deleted_at);
CREATE INDEX IF NOT EXISTS idx_analyticsevents_timestamp ON analytics_events(timestamp);
`