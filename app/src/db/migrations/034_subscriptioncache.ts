export default `
CREATE TABLE IF NOT EXISTS subscription_cache (
  id                TEXT PRIMARY KEY,
  user_id           TEXT NOT NULL,
  package_id        TEXT NOT NULL,
  entitlement_token TEXT NOT NULL,
  signed_at         TEXT NOT NULL,
  expires_at        TEXT NOT NULL,
  version           INTEGER NOT NULL DEFAULT 1,
  created_at        TEXT NOT NULL,
  updated_at        TEXT NOT NULL,
  deleted_at        TEXT
);
CREATE INDEX IF NOT EXISTS idx_subscriptioncache_user ON subscription_cache(user_id, deleted_at);
`