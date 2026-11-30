export default `
CREATE TABLE IF NOT EXISTS budgets (
  id            TEXT PRIMARY KEY,
  category_id   TEXT,
  period        TEXT NOT NULL DEFAULT 'monthly' CHECK (period IN ('monthly')),
  amount_minor  INTEGER NOT NULL CHECK (amount_minor >= 0),
  currency      TEXT NOT NULL DEFAULT 'KES',
  note          TEXT,
  created_at    TEXT NOT NULL,
  updated_at    TEXT NOT NULL,
  deleted_at    TEXT
);
CREATE INDEX IF NOT EXISTS idx_budgets_category ON budgets(category_id, deleted_at);

CREATE TABLE IF NOT EXISTS budget_history (
  id            TEXT PRIMARY KEY,
  budget_id     TEXT NOT NULL,
  amount_minor  INTEGER NOT NULL,
  changed_at    TEXT NOT NULL,
  note          TEXT
);
CREATE INDEX IF NOT EXISTS idx_budget_history_budget ON budget_history(budget_id, changed_at DESC);
`;
