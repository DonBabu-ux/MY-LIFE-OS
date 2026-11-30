export default `
CREATE TABLE IF NOT EXISTS trial_history (
  id                TEXT PRIMARY KEY,
  user_id           TEXT NOT NULL,
  package_id        TEXT NOT NULL,
  started_at        TEXT NOT NULL,
  ended_at          TEXT,
  days_elapsed      INTEGER NOT NULL DEFAULT 0,
  reason            TEXT,
  notes             TEXT,
  created_at        TEXT NOT NULL,
  updated_at        TEXT NOT NULL,
  deleted_at        TEXT
);
CREATE INDEX IF NOT EXISTS idx_trialhistory_user ON trial_history(user_id, deleted_at);
`