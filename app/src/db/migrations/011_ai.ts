export default `
-- AI model catalogue. Binary weights live in app-private files; only metadata
-- is stored here. No destructive statements: retries reuse existing records.
CREATE TABLE IF NOT EXISTS ai_models (
  id                 TEXT PRIMARY KEY,
  model_id           TEXT NOT NULL,
  name               TEXT NOT NULL,
  provider           TEXT NOT NULL DEFAULT 'local',
  kind               TEXT NOT NULL CHECK (kind IN ('llm','asr','ocr','embedding','live_asr')),
  version            TEXT NOT NULL DEFAULT '1',
  size_bytes         INTEGER NOT NULL DEFAULT 0,
  local_path         TEXT,
  checksum_sha256    TEXT,
  source_url         TEXT,
  status             TEXT NOT NULL DEFAULT 'not_installed',
  runtime_compatibility TEXT NOT NULL DEFAULT 'unknown',
  is_default         INTEGER NOT NULL DEFAULT 0,
  created_at         TEXT NOT NULL,
  updated_at         TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_ai_models_kind ON ai_models(kind, status);

CREATE TABLE IF NOT EXISTS ai_jobs (
  id            TEXT PRIMARY KEY,
  kind          TEXT NOT NULL,
  mode          TEXT NOT NULL DEFAULT 'local',
  status        TEXT NOT NULL DEFAULT 'queued',
  input_ref     TEXT,
  output_ref    TEXT,
  progress      INTEGER NOT NULL DEFAULT 0,
  model_id      TEXT,
  error         TEXT,
  created_at    TEXT NOT NULL,
  updated_at    TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_ai_jobs_status ON ai_jobs(status, created_at DESC);

CREATE TABLE IF NOT EXISTS recordings (
  id               TEXT PRIMARY KEY,
  title            TEXT NOT NULL,
  subject          TEXT,
  quality          TEXT NOT NULL DEFAULT 'medium',
  status           TEXT NOT NULL DEFAULT 'recording',
  started_at       TEXT NOT NULL,
  ended_at         TEXT,
  duration_ms      INTEGER NOT NULL DEFAULT 0,
  storage_path     TEXT,
  mime             TEXT NOT NULL DEFAULT 'audio/m4a',
  size_bytes       INTEGER NOT NULL DEFAULT 0,
  important_moments TEXT NOT NULL DEFAULT '[]',
  created_at       TEXT NOT NULL,
  updated_at       TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_recordings_started ON recordings(started_at DESC);

CREATE TABLE IF NOT EXISTS recording_segments (
  id           TEXT PRIMARY KEY,
  recording_id TEXT NOT NULL REFERENCES recordings(id) ON DELETE CASCADE,
  sequence     INTEGER NOT NULL,
  path         TEXT NOT NULL,
  duration_ms  INTEGER NOT NULL DEFAULT 0,
  size_bytes   INTEGER NOT NULL DEFAULT 0,
  status       TEXT NOT NULL DEFAULT 'complete',
  created_at   TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_recording_segments_parent ON recording_segments(recording_id, sequence);

CREATE TABLE IF NOT EXISTS transcripts (
  id            TEXT PRIMARY KEY,
  recording_id  TEXT REFERENCES recordings(id) ON DELETE CASCADE,
  document_id   TEXT,
  kind          TEXT NOT NULL DEFAULT 'original',
  language      TEXT,
  text          TEXT NOT NULL DEFAULT '',
  source        TEXT NOT NULL DEFAULT 'local',
  model_id      TEXT,
  created_at    TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_transcripts_recording ON transcripts(recording_id, kind);

CREATE TABLE IF NOT EXISTS transcript_segments (
  id           TEXT PRIMARY KEY,
  transcript_id TEXT NOT NULL REFERENCES transcripts(id) ON DELETE CASCADE,
  start_ms     INTEGER NOT NULL,
  end_ms       INTEGER NOT NULL DEFAULT 0,
  speaker      TEXT,
  text         TEXT NOT NULL DEFAULT '',
  confidence   REAL
);
CREATE INDEX IF NOT EXISTS idx_transcript_segments_parent ON transcript_segments(transcript_id, start_ms);

CREATE TABLE IF NOT EXISTS documents (
  id          TEXT PRIMARY KEY,
  title       TEXT NOT NULL,
  source      TEXT NOT NULL,
  path        TEXT NOT NULL,
  mime        TEXT NOT NULL DEFAULT 'application/pdf',
  page_count  INTEGER NOT NULL DEFAULT 0,
  size_bytes  INTEGER NOT NULL DEFAULT 0,
  created_at  TEXT NOT NULL,
  updated_at  TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_documents_created ON documents(created_at DESC);

CREATE TABLE IF NOT EXISTS document_pages (
  id          TEXT PRIMARY KEY,
  document_id TEXT NOT NULL REFERENCES documents(id) ON DELETE CASCADE,
  page_number INTEGER NOT NULL,
  path        TEXT,
  ocr_text    TEXT NOT NULL DEFAULT '',
  width       INTEGER,
  height      INTEGER,
  created_at  TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_document_pages_parent ON document_pages(document_id, page_number);

CREATE TABLE IF NOT EXISTS generated_pdfs (
  id          TEXT PRIMARY KEY,
  title       TEXT NOT NULL,
  source_kind TEXT NOT NULL,
  source_id   TEXT,
  path        TEXT NOT NULL,
  page_count  INTEGER NOT NULL DEFAULT 0,
  size_bytes  INTEGER NOT NULL DEFAULT 0,
  template    TEXT NOT NULL DEFAULT 'standard',
  metadata    TEXT NOT NULL DEFAULT '{}',
  created_at  TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_generated_pdfs_created ON generated_pdfs(created_at DESC);

CREATE TABLE IF NOT EXISTS ai_summaries (
  id          TEXT PRIMARY KEY,
  source_kind TEXT NOT NULL,
  source_id   TEXT,
  model_id    TEXT,
  content     TEXT NOT NULL DEFAULT '',
  created_at  TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_ai_summaries_source ON ai_summaries(source_kind, source_id);

CREATE TABLE IF NOT EXISTS study_materials (
  id          TEXT PRIMARY KEY,
  source_kind TEXT NOT NULL,
  source_id   TEXT,
  kind        TEXT NOT NULL,
  content     TEXT NOT NULL DEFAULT '',
  model_id    TEXT,
  created_at  TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_study_materials_source ON study_materials(source_kind, source_id, kind);

CREATE TABLE IF NOT EXISTS flashcards (
  id                TEXT PRIMARY KEY,
  study_material_id TEXT REFERENCES study_materials(id) ON DELETE CASCADE,
  front             TEXT NOT NULL,
  back              TEXT NOT NULL,
  created_at        TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_flashcards_parent ON flashcards(study_material_id);

CREATE TABLE IF NOT EXISTS model_preferences (
  key        TEXT PRIMARY KEY,
  value      TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
`;
