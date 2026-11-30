export default `
CREATE TABLE IF NOT EXISTS ai_usage_ledger (
  id                TEXT PRIMARY KEY,
  user_id           TEXT NOT NULL,
  model_id          TEXT NOT NULL,
  model_version     TEXT,
  operation         TEXT NOT NULL,
  input_tokens      INTEGER NOT NULL DEFAULT 0,
  output_tokens     INTEGER NOT NULL DEFAULT 0,
  audio_minutes     INTEGER NOT NULL DEFAULT 0,
  image_operations  INTEGER NOT NULL DEFAULT 0,
  document_operations INTEGER NOT NULL DEFAULT 0,
  job_duration_ms   INTEGER NOT NULL DEFAULT 0,
  timestamp         TEXT NOT NULL,
  estimated_consumption INTEGER NOT NULL DEFAULT 0,
  reservation_id    TEXT,
  created_at        TEXT NOT NULL,
  updated_at        TEXT NOT NULL,
  deleted_at        TEXT
);
CREATE INDEX IF NOT EXISTS idx_aiusageledger_user ON ai_usage_ledger(user_id, deleted_at);
CREATE INDEX IF NOT EXISTS idx_aiusageledger_model ON ai_usage_ledger(model_id, deleted_at);
`