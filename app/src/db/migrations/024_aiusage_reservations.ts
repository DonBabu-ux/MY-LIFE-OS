export default `
CREATE TABLE IF NOT EXISTS ai_usage_reservations (
  id                TEXT PRIMARY KEY,
  user_id           TEXT NOT NULL,
  model_id          TEXT NOT NULL,
  reservation_type  TEXT NOT NULL DEFAULT 'operation' CHECK (reservation_type IN ('operation', 'session', 'document')),
  duration_minutes  INTEGER NOT NULL DEFAULT 0,
  input_tokens      INTEGER NOT NULL DEFAULT 0,
  output_tokens     INTEGER NOT NULL DEFAULT 0,
  audio_minutes     INTEGER NOT NULL DEFAULT 0,
  image_operations  INTEGER NOT NULL DEFAULT 0,
  document_operations INTEGER NOT NULL DEFAULT 0,
  started_at        TEXT,
  expires_at        TEXT NOT NULL,
  status            TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'expired', 'cancelled')),
  created_at        TEXT NOT NULL,
  updated_at        TEXT NOT NULL,
  deleted_at        TEXT
);
CREATE INDEX IF NOT EXISTS idx_aiusage_reservations_user ON ai_usage_reservations(user_id, deleted_at);
`