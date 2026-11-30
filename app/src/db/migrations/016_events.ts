export default `
CREATE TABLE IF NOT EXISTS events (
  id                    TEXT PRIMARY KEY,
  title                 TEXT NOT NULL,
  description           TEXT,
  start_at              TEXT NOT NULL,
  end_at                TEXT NOT NULL,
  all_day               INTEGER NOT NULL DEFAULT 0,
  location              TEXT,
  reminder_minutes      INTEGER NOT NULL DEFAULT 0,
  created_at            TEXT NOT NULL,
  updated_at            TEXT NOT NULL,
  deleted_at            TEXT
);
CREATE INDEX IF NOT EXISTS idx_events_start ON events(start_at, deleted_at);
`;
