export default `
CREATE TABLE IF NOT EXISTS mpesa_accounts (
  id                TEXT PRIMARY KEY,
  phone_number      TEXT NOT NULL UNIQUE,
  registered        INTEGER NOT NULL DEFAULT 0,
  consent_given     INTEGER NOT NULL DEFAULT 0,
  last_sms_at       TEXT,
  balance_minor     INTEGER NOT NULL DEFAULT 0 CHECK (balance_minor >= 0),
  currency          TEXT NOT NULL DEFAULT 'KES',
  note              TEXT,
  created_at        TEXT NOT NULL,
  updated_at        TEXT NOT NULL,
  deleted_at        TEXT
);
CREATE INDEX IF NOT EXISTS idx_mpesaaccounts_phone ON mpesa_accounts(phone_number, deleted_at);
`;