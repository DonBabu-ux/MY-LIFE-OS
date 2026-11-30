export default `
CREATE TABLE IF NOT EXISTS subscription_state (
  id                TEXT PRIMARY KEY,
  user_id           TEXT NOT NULL,
  package_id        TEXT NOT NULL,
  status            TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('trial', 'active', 'expired', 'cancelled', 'paused')),
  started_at        TEXT NOT NULL,
  expires_at        TEXT NOT NULL,
  trial_ends_at     TEXT,
  cancelled_at      TEXT,
  resumed_at        TEXT,
  auto_renew        INTEGER NOT NULL DEFAULT 1 CHECK (auto_renew IN (0, 1)),
  payment_provider  TEXT NOT NULL DEFAULT 'none',
  provider_transaction_id TEXT,
  notes             TEXT,
  created_at        TEXT NOT NULL,
  updated_at        TEXT NOT NULL,
  deleted_at        TEXT
);
CREATE INDEX IF NOT EXISTS idx_subscriptionstate_user ON subscription_state(user_id, deleted_at);
CREATE INDEX IF NOT EXISTS idx_subscriptionstate_status ON subscription_state(status, deleted_at);
`