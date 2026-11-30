export default `
CREATE TABLE IF NOT EXISTS campaign_interactions (
  id                TEXT PRIMARY KEY,
  user_id           TEXT,
  campaign_id       TEXT NOT NULL,
  event_type        TEXT NOT NULL,
  timestamp         TEXT NOT NULL,
  metadata          TEXT,
  clicked           INTEGER NOT NULL DEFAULT 0,
  converted         INTEGER NOT NULL DEFAULT 0,
  created_at        TEXT NOT NULL,
  updated_at        TEXT NOT NULL,
  deleted_at        TEXT
);
CREATE INDEX IF NOT EXISTS idx_campaigninteractions_user ON campaign_interactions(user_id, deleted_at);
CREATE INDEX IF NOT EXISTS idx_campaigninteractions_campaign ON campaign_interactions(campaign_id, deleted_at);
`