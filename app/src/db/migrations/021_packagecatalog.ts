export default `
CREATE TABLE IF NOT EXISTS package_catalog (
  id                TEXT PRIMARY KEY,
  name              TEXT NOT NULL,
  description       TEXT,
  price_kes         INTEGER NOT NULL DEFAULT 0,
  price_currency    TEXT NOT NULL DEFAULT 'KES',
  duration          TEXT NOT NULL DEFAULT 'monthly' CHECK (duration IN ('daily', 'weekly', 'monthly', 'annual')),
  kind              TEXT NOT NULL DEFAULT 'recurring' CHECK (kind in ('non_recurring', 'recurring', 'trial')),
  features          TEXT NOT NULL DEFAULT '{}',
  usage_allowance   INTEGER NOT NULL DEFAULT 0,
  usage_unit        TEXT NOT NULL DEFAULT 'operations',
  trial_eligible    INTEGER NOT NULL DEFAULT 1 CHECK (trial_eligible IN (0, 1)),
  is_active         INTEGER NOT NULL DEFAULT 1 CHECK (is_active IN (0, 1)),
  sort_order        INTEGER NOT NULL DEFAULT 0,
  created_at        TEXT NOT NULL,
  updated_at        TEXT NOT NULL,
  deleted_at        TEXT
);
CREATE INDEX IF NOT EXISTS idx_packagecatalog_active ON package_catalog(is_active, deleted_at);
`