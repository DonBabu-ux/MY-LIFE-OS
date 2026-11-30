export default `
CREATE TABLE IF NOT EXISTS notification_preferences (
  id                TEXT PRIMARY KEY,
  user_id           TEXT NOT NULL,
  categories        TEXT NOT NULL DEFAULT '[]',
  quiet_hours_start TEXT,
  quiet_hours_end   TEXT,
  frequency_limit   INTEGER NOT NULL DEFAULT 0,
  enabled           INTEGER NOT NULL DEFAULT 1 CHECK (enabled IN (0, 1)),
  created_at        TEXT NOT NULL,
  updated_at        TEXT NOT NULL,
  deleted_at        TEXT
);
CREATE INDEX IF NOT EXISTS idx_notificationpreferences_user ON notification_preferences(user_id, deleted_at);
`