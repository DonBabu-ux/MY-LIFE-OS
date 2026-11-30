export default `
CREATE TABLE IF NOT EXISTS advertising_preferences (
  id                TEXT PRIMARY KEY,
  user_id           TEXT,
  consent_given     INTEGER NOT NULL DEFAULT 0 CHECK (consent_given IN (0, 1)),
  personalized_ads  INTEGER NOT NULL DEFAULT 1 CHECK (personalized_ads IN (0, 1)),
  categories        TEXT NOT NULL DEFAULT '[]',
  opted_out         INTEGER NOT NULL DEFAULT 0 CHECK (opted_out IN (0, 1)),
  created_at        TEXT NOT NULL,
  updated_at        TEXT NOT NULL,
  deleted_at        TEXT
);
CREATE INDEX IF NOT EXISTS idx_advertisingpreferences_user ON advertising_preferences(user_id, deleted_at);
`