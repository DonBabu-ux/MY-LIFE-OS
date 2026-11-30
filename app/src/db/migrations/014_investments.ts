export default `
CREATE TABLE IF NOT EXISTS investments (
  id                    TEXT PRIMARY KEY,
  name                  TEXT NOT NULL,
  type                  TEXT NOT NULL CHECK (type IN ('stocks','crypto','funds','bonds','other')),
  invested_minor        INTEGER NOT NULL DEFAULT 0 CHECK (invested_minor >= 0),
  current_value_minor   INTEGER NOT NULL DEFAULT 0 CHECK (current_value_minor >= 0),
  currency              TEXT NOT NULL DEFAULT 'KES',
  notes                 TEXT,
  created_at            TEXT NOT NULL,
  updated_at            TEXT NOT NULL,
  deleted_at            TEXT
);
CREATE INDEX IF NOT EXISTS idx_investments_type ON investments(type, deleted_at);

CREATE TABLE IF NOT EXISTS investment_history (
  id              TEXT PRIMARY KEY,
  investment_id   TEXT NOT NULL,
  kind            TEXT NOT NULL CHECK (kind IN ('contribution','withdrawal','valuation')),
  amount_minor    INTEGER NOT NULL,
  note            TEXT,
  created_at      TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_investment_history_item ON investment_history(investment_id, created_at DESC);
`;
