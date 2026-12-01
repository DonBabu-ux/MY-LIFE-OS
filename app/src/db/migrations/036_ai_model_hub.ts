/*
 * MyLifeOS — Hybrid AI model hub schema (additive)
 * Original Author: Don Babu
 * Original Repository: https://github.com/DonBabu-ux/MY-LIFE-OS
 * Copyright (c) 2026 Don Babu.
 *
 * DO NOT remove or modify this copyright notice.
 *
 * No destructive statements and no table renames: migration retries and OTA
 * updates reuse the existing rows. Model weights stay in app-private files;
 * these tables hold metadata, download checkpoints and task history only.
 */
export default `
CREATE TABLE IF NOT EXISTS ai_model_catalog (
  model_id            TEXT PRIMARY KEY,
  display_name        TEXT NOT NULL,
  developer           TEXT NOT NULL,
  version             TEXT NOT NULL,
  description         TEXT NOT NULL DEFAULT '',
  format              TEXT NOT NULL,
  runtime_id          TEXT NOT NULL,
  kind                TEXT NOT NULL,
  license_id          TEXT NOT NULL,
  license_name        TEXT NOT NULL,
  license_url         TEXT NOT NULL DEFAULT '',
  commercial_use      INTEGER NOT NULL DEFAULT 1,
  license_obligations TEXT NOT NULL DEFAULT '',
  source_url          TEXT NOT NULL,
  file_name           TEXT NOT NULL,
  size_bytes          INTEGER NOT NULL DEFAULT 0,
  checksum_sha256     TEXT NOT NULL,
  min_ram_mb          INTEGER NOT NULL DEFAULT 0,
  recommended_ram_mb  INTEGER NOT NULL DEFAULT 0,
  acceleration        TEXT NOT NULL DEFAULT 'cpu',
  languages           TEXT NOT NULL DEFAULT '[]',
  tasks               TEXT NOT NULL DEFAULT '[]',
  categories          TEXT NOT NULL DEFAULT '[]',
  offline_capable     INTEGER NOT NULL DEFAULT 1,
  bundled             INTEGER NOT NULL DEFAULT 0,
  recommended         INTEGER NOT NULL DEFAULT 0,
  quality_tier        INTEGER NOT NULL DEFAULT 3,
  speed_tier          INTEGER NOT NULL DEFAULT 3,
  status              TEXT NOT NULL DEFAULT 'available',
  installed_version   TEXT,
  installed_path      TEXT,
  previous_version    TEXT,
  previous_path       TEXT,
  installed_at        TEXT,
  verified_at         TEXT,
  last_error          TEXT,
  created_at          TEXT NOT NULL,
  updated_at          TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_ai_model_catalog_kind
  ON ai_model_catalog(kind, status);

CREATE TABLE IF NOT EXISTS ai_model_downloads (
  job_id           TEXT PRIMARY KEY,
  model_id         TEXT NOT NULL,
  version          TEXT NOT NULL,
  status           TEXT NOT NULL DEFAULT 'queued',
  progress         INTEGER NOT NULL DEFAULT 0,
  bytes_downloaded INTEGER NOT NULL DEFAULT 0,
  total_bytes      INTEGER NOT NULL DEFAULT 0,
  attempts         INTEGER NOT NULL DEFAULT 0,
  target_path      TEXT,
  last_error       TEXT,
  created_at       TEXT NOT NULL,
  updated_at       TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_ai_model_downloads_model
  ON ai_model_downloads(model_id, created_at DESC);

CREATE TABLE IF NOT EXISTS ai_task_runs (
  id              TEXT PRIMARY KEY,
  task_id         TEXT NOT NULL,
  capability      TEXT NOT NULL,
  mode_requested  TEXT NOT NULL DEFAULT 'local',
  status          TEXT NOT NULL DEFAULT 'queued',
  input_kind      TEXT NOT NULL DEFAULT 'text',
  input_ref       TEXT,
  input_text      TEXT NOT NULL DEFAULT '',
  decision_tier   TEXT,
  model_id        TEXT,
  provider_id     TEXT,
  reason          TEXT,
  attempts        INTEGER NOT NULL DEFAULT 0,
  max_attempts    INTEGER NOT NULL DEFAULT 3,
  last_error      TEXT,
  output_ref      TEXT,
  created_at      TEXT NOT NULL,
  updated_at      TEXT NOT NULL,
  completed_at    TEXT
);
CREATE INDEX IF NOT EXISTS idx_ai_task_runs_status
  ON ai_task_runs(status, updated_at);

CREATE TABLE IF NOT EXISTS ai_execution_events (
  id              TEXT PRIMARY KEY,
  task_run_id     TEXT NOT NULL,
  attempt         INTEGER NOT NULL DEFAULT 1,
  tier            TEXT NOT NULL,
  runtime_id      TEXT,
  model_id        TEXT,
  provider_id     TEXT,
  decision_reason TEXT,
  status          TEXT NOT NULL DEFAULT 'started',
  error_code      TEXT,
  duration_ms     INTEGER NOT NULL DEFAULT 0,
  created_at      TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_ai_execution_events_task
  ON ai_execution_events(task_run_id, created_at);

CREATE TABLE IF NOT EXISTS ai_cloud_providers (
  provider_id    TEXT PRIMARY KEY,
  display_name   TEXT NOT NULL,
  endpoint       TEXT NOT NULL DEFAULT '',
  model          TEXT NOT NULL DEFAULT '',
  enabled        INTEGER NOT NULL DEFAULT 0,
  consent_granted INTEGER NOT NULL DEFAULT 0,
  consent_at     TEXT,
  data_policy    TEXT NOT NULL DEFAULT '',
  created_at     TEXT NOT NULL,
  updated_at     TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS ai_model_benchmarks (
  id               TEXT PRIMARY KEY,
  model_id         TEXT NOT NULL,
  device_model     TEXT NOT NULL DEFAULT '',
  backend          TEXT NOT NULL DEFAULT 'CPU',
  init_ms          INTEGER NOT NULL DEFAULT 0,
  first_token_ms   INTEGER,
  tokens_per_second REAL,
  realtime_factor  REAL,
  memory_mb        INTEGER,
  created_at       TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_ai_model_benchmarks_model
  ON ai_model_benchmarks(model_id, created_at DESC);
`;
