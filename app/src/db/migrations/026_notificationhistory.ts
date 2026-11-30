export default `
CREATE TABLE IF NOT EXISTS notification_history (
  id                TEXT PRIMARY KEY,
  user_id           TEXT,
  template_key      TEXT NOT NULL,
  category          TEXT NOT NULL,
  sent_at           TEXT NOT NULL,
  delivered         INTEGER NOT NULL DEFAULT 0,
  read              INTEGER NOT NULL DEFAULT 0,
  dismissed         INTEGER NOT NULL DEFAULT 0,
  action_taken      TEXT,
  created_at        TEXT NOT NULL,
  updated_at        TEXT NOT NULL,
  deleted_at        TEXT
);
CREATE INDEX IF NOT EXISTS idx_notificationhistory_user ON notification_history(user_id, deleted_at);
CREATE INDEX IF NOT EXISTS idx_notificationhistory_template ON notification_history(template_key, deleted_at);
`