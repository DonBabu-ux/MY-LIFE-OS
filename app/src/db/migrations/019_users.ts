export default `
CREATE TABLE IF NOT EXISTS users (
  id                TEXT PRIMARY KEY,
  display_name      TEXT NOT NULL DEFAULT 'M.Y.O.S. User',
  caller_visibility INTEGER NOT NULL DEFAULT 0 CHECK (caller_visibility IN (0, 1)),
  created_at        TEXT NOT NULL,
  updated_at        TEXT NOT NULL,
  deleted_at        TEXT
);
CREATE INDEX IF NOT EXISTS idx_users_display ON users(display_name, deleted_at);
`