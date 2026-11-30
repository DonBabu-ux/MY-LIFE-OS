export default `
CREATE TABLE IF NOT EXISTS standalone_reminders (
  id                TEXT PRIMARY KEY,
  title             TEXT NOT NULL,
  note              TEXT,
  fire_at           TEXT NOT NULL,
  repeat_rule       TEXT NOT NULL DEFAULT 'none' CHECK (repeat_rule IN ('none','daily','weekly','monthly')),
  enabled           INTEGER NOT NULL DEFAULT 1,
  notification_id   INTEGER,
  fired             INTEGER NOT NULL DEFAULT 0,
  created_at        TEXT NOT NULL,
  updated_at        TEXT NOT NULL,
  deleted_at        TEXT
);
CREATE INDEX IF NOT EXISTS idx_standalone_reminders_fire ON standalone_reminders(fire_at, enabled, deleted_at);
`;
