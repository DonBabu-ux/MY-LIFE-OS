export default `
CREATE TABLE IF NOT EXISTS device_diagnostics (
  id                TEXT PRIMARY KEY,
  user_id           TEXT,
  timestamp         TEXT NOT NULL,
  battery_percentage INTEGER,
  charging_status   INTEGER,
  charging_type     TEXT,
  battery_saver     INTEGER,
  wifi_state        INTEGER,
  cellular_state    INTEGER,
  offline_state     INTEGER,
  storage_available INTEGER,
  app_version       TEXT,
  android_version   TEXT,
  model_identifier  TEXT,
  crash_report      TEXT,
  ai_model_loading_ms INTEGER,
  ai_processing_ms  INTEGER,
  created_at        TEXT NOT NULL,
  updated_at        TEXT NOT NULL,
  deleted_at        TEXT
);
CREATE INDEX IF NOT EXISTS idx_devicediagnostics_user ON device_diagnostics(user_id, deleted_at);
`