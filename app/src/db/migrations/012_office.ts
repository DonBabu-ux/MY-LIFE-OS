export default `
-- MyOffice ecosystem metadata. Large binaries stay in app-private files;
-- only references and searchable metadata are stored here. Every statement is
-- retry-safe and additive so an interrupted migration cannot lose user data.

CREATE TABLE IF NOT EXISTS document_folders (
  id          TEXT PRIMARY KEY,
  name        TEXT NOT NULL,
  parent_id   TEXT REFERENCES document_folders(id) ON DELETE SET NULL,
  path        TEXT,
  created_at  TEXT NOT NULL,
  updated_at  TEXT NOT NULL,
  deleted_at  TEXT
);
CREATE INDEX IF NOT EXISTS idx_document_folders_parent ON document_folders(parent_id, name);

CREATE TABLE IF NOT EXISTS office_documents (
  id                TEXT PRIMARY KEY,
  title             TEXT NOT NULL,
  kind              TEXT NOT NULL CHECK (kind IN ('document','spreadsheet','presentation','pdf','image','audio','transcript','scan','ai_generated')),
  mime              TEXT NOT NULL,
  path              TEXT NOT NULL,
  extension         TEXT,
  folder_id         TEXT REFERENCES document_folders(id) ON DELETE SET NULL,
  size_bytes        INTEGER NOT NULL DEFAULT 0,
  page_count        INTEGER NOT NULL DEFAULT 0,
  document_version  INTEGER NOT NULL DEFAULT 1,
  is_favorite       INTEGER NOT NULL DEFAULT 0,
  trashed_at        TEXT,
  source_kind       TEXT,
  source_id         TEXT,
  metadata          TEXT NOT NULL DEFAULT '{}',
  created_at        TEXT NOT NULL,
  updated_at        TEXT NOT NULL,
  deleted_at        TEXT,
  sync_state        TEXT NOT NULL DEFAULT 'local',
  version           INTEGER NOT NULL DEFAULT 1
);
CREATE INDEX IF NOT EXISTS idx_office_documents_kind ON office_documents(kind, updated_at DESC);
CREATE INDEX IF NOT EXISTS idx_office_documents_folder ON office_documents(folder_id);
CREATE INDEX IF NOT EXISTS idx_office_documents_source ON office_documents(source_kind, source_id);
CREATE INDEX IF NOT EXISTS idx_office_documents_trash ON office_documents(trashed_at);

CREATE TABLE IF NOT EXISTS document_versions (
  id                TEXT PRIMARY KEY,
  document_id       TEXT NOT NULL REFERENCES office_documents(id) ON DELETE CASCADE,
  version_number    INTEGER NOT NULL,
  path              TEXT NOT NULL,
  size_bytes        INTEGER NOT NULL DEFAULT 0,
  change_note       TEXT,
  created_at        TEXT NOT NULL,
  UNIQUE(document_id, version_number)
);
CREATE INDEX IF NOT EXISTS idx_document_versions_parent ON document_versions(document_id, version_number DESC);

CREATE TABLE IF NOT EXISTS pdf_annotations (
  id            TEXT PRIMARY KEY,
  document_id   TEXT NOT NULL REFERENCES office_documents(id) ON DELETE CASCADE,
  page_number   INTEGER NOT NULL DEFAULT 1,
  type          TEXT NOT NULL CHECK (type IN ('text','image','link','highlight','underline','strikeout','ink','comment','note','stamp','shape','form_field')),
  rect          TEXT,
  content       TEXT,
  color         TEXT,
  image_path    TEXT,
  field_name    TEXT,
  field_value   TEXT,
  author        TEXT,
  created_at    TEXT NOT NULL,
  updated_at    TEXT NOT NULL,
  deleted_at    TEXT
);
CREATE INDEX IF NOT EXISTS idx_pdf_annotations_document ON pdf_annotations(document_id, page_number);

CREATE TABLE IF NOT EXISTS pdf_signatures (
  id                  TEXT PRIMARY KEY,
  document_id         TEXT NOT NULL REFERENCES office_documents(id) ON DELETE CASCADE,
  page_number         INTEGER NOT NULL DEFAULT 1,
  kind                TEXT NOT NULL CHECK (kind IN ('visual','digital')),
  rect                TEXT,
  image_path          TEXT,
  signer              TEXT,
  signed_at           TEXT,
  certificate_info    TEXT,
  verification_status TEXT NOT NULL DEFAULT 'not_verified',
  created_at          TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_pdf_signatures_document ON pdf_signatures(document_id, page_number);

CREATE TABLE IF NOT EXISTS spreadsheets (
  id              TEXT PRIMARY KEY,
  document_id     TEXT NOT NULL REFERENCES office_documents(id) ON DELETE CASCADE,
  engine          TEXT NOT NULL DEFAULT 'sheetjs',
  path            TEXT NOT NULL,
  workbook_meta   TEXT NOT NULL DEFAULT '{}',
  created_at      TEXT NOT NULL,
  updated_at      TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_spreadsheets_document ON spreadsheets(document_id);

CREATE TABLE IF NOT EXISTS spreadsheet_sheets (
  id              TEXT PRIMARY KEY,
  spreadsheet_id  TEXT NOT NULL REFERENCES spreadsheets(id) ON DELETE CASCADE,
  name            TEXT NOT NULL,
  position        INTEGER NOT NULL DEFAULT 0,
  data_path       TEXT,
  formulas_path   TEXT,
  charts_path     TEXT,
  created_at      TEXT NOT NULL,
  updated_at      TEXT NOT NULL,
  UNIQUE(spreadsheet_id, name)
);
CREATE INDEX IF NOT EXISTS idx_spreadsheet_sheets_parent ON spreadsheet_sheets(spreadsheet_id, position);

CREATE TABLE IF NOT EXISTS presentations (
  id              TEXT PRIMARY KEY,
  document_id     TEXT NOT NULL REFERENCES office_documents(id) ON DELETE CASCADE,
  engine          TEXT NOT NULL DEFAULT 'pptxgenjs',
  path            TEXT NOT NULL,
  theme           TEXT NOT NULL DEFAULT 'default',
  slide_count     INTEGER NOT NULL DEFAULT 0,
  created_at      TEXT NOT NULL,
  updated_at      TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_presentations_document ON presentations(document_id);

CREATE TABLE IF NOT EXISTS presentation_slides (
  id              TEXT PRIMARY KEY,
  presentation_id TEXT NOT NULL REFERENCES presentations(id) ON DELETE CASCADE,
  position        INTEGER NOT NULL DEFAULT 0,
  title           TEXT,
  content_path    TEXT,
  notes           TEXT,
  layout          TEXT,
  created_at      TEXT NOT NULL,
  updated_at      TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_presentation_slides_parent ON presentation_slides(presentation_id, position);

CREATE TABLE IF NOT EXISTS ai_document_jobs (
  id            TEXT PRIMARY KEY,
  kind          TEXT NOT NULL CHECK (kind IN ('write','rewrite','summarize','translate','explain','chat','generate','spellcheck','presentation','insights')),
  document_id   TEXT REFERENCES office_documents(id) ON DELETE SET NULL,
  mode          TEXT NOT NULL DEFAULT 'local',
  model_id      TEXT,
  prompt        TEXT,
  status        TEXT NOT NULL DEFAULT 'queued',
  progress      INTEGER NOT NULL DEFAULT 0,
  input_ref     TEXT,
  output_ref    TEXT,
  error         TEXT,
  created_at    TEXT NOT NULL,
  updated_at    TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_ai_document_jobs_document ON ai_document_jobs(document_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_ai_document_jobs_status ON ai_document_jobs(status);

CREATE TABLE IF NOT EXISTS ai_translation_jobs (
  id                TEXT PRIMARY KEY,
  document_id       TEXT REFERENCES office_documents(id) ON DELETE SET NULL,
  source_language   TEXT,
  target_language   TEXT NOT NULL,
  model_id          TEXT,
  status            TEXT NOT NULL DEFAULT 'queued',
  progress          INTEGER NOT NULL DEFAULT 0,
  input_ref         TEXT,
  output_ref        TEXT,
  error             TEXT,
  created_at        TEXT NOT NULL,
  updated_at        TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_ai_translation_jobs_document ON ai_translation_jobs(document_id, created_at DESC);

CREATE TABLE IF NOT EXISTS document_embeddings (
  id            TEXT PRIMARY KEY,
  document_id   TEXT NOT NULL REFERENCES office_documents(id) ON DELETE CASCADE,
  source_kind   TEXT NOT NULL DEFAULT 'document',
  source_ref    TEXT,
  page_number   INTEGER,
  chunk_index   INTEGER NOT NULL,
  text_hash     TEXT NOT NULL,
  content       TEXT NOT NULL DEFAULT '',
  embedding     BLOB,
  model_id      TEXT,
  created_at    TEXT NOT NULL,
  UNIQUE(document_id, source_ref, chunk_index, model_id)
);
CREATE INDEX IF NOT EXISTS idx_document_embeddings_document ON document_embeddings(document_id, chunk_index);

CREATE TABLE IF NOT EXISTS file_favourites (
  id          TEXT PRIMARY KEY,
  file_id     TEXT NOT NULL,
  kind        TEXT NOT NULL DEFAULT 'office_document',
  created_at  TEXT NOT NULL,
  UNIQUE(file_id, kind)
);
CREATE INDEX IF NOT EXISTS idx_file_favourites_file ON file_favourites(file_id);

CREATE TABLE IF NOT EXISTS file_metadata (
  id          TEXT PRIMARY KEY,
  file_id     TEXT NOT NULL,
  kind        TEXT NOT NULL DEFAULT 'office_document',
  key         TEXT NOT NULL,
  value       TEXT,
  created_at  TEXT NOT NULL,
  updated_at  TEXT NOT NULL,
  UNIQUE(file_id, kind, key)
);
CREATE INDEX IF NOT EXISTS idx_file_metadata_file ON file_metadata(file_id, key);
`;
