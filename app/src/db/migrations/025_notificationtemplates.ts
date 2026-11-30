export default `
CREATE TABLE IF NOT EXISTS notification_templates (
  id                TEXT PRIMARY KEY,
  category          TEXT NOT NULL,
  key               TEXT NOT NULL,
  template_text     TEXT NOT NULL,
  variation_index   INTEGER NOT NULL DEFAULT 0,
  created_at        TEXT NOT NULL,
  updated_at        TEXT NOT NULL,
  deleted_at        TEXT
);
CREATE INDEX IF NOT EXISTS idx_notificationtemplates_key ON notification_templates(key, deleted_at);
`