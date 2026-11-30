export default `
CREATE TABLE IF NOT EXISTS recurring_income (
  id            TEXT PRIMARY KEY,
  source        TEXT NOT NULL,
  amount_minor  INTEGER NOT NULL CHECK (amount_minor > 0),
  currency      TEXT NOT NULL DEFAULT 'KES',
  frequency     TEXT NOT NULL CHECK (frequency IN ('weekly','monthly','yearly')),
  next_date     TEXT NOT NULL,
  category_id   TEXT,
  note          TEXT,
  enabled       INTEGER NOT NULL DEFAULT 1,
  created_at    TEXT NOT NULL,
  updated_at    TEXT NOT NULL,
  deleted_at    TEXT
);
CREATE INDEX IF NOT EXISTS idx_recurring_income_next ON recurring_income(next_date, enabled, deleted_at);
`;
