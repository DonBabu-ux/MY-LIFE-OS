export default `
CREATE TABLE notification_schedules (
  id               TEXT PRIMARY KEY,
  kind             TEXT NOT NULL,
  title            TEXT NOT NULL,
  body             TEXT NOT NULL,
  channel_id       TEXT NOT NULL,
  fire_at          TEXT NOT NULL,
  repeat_rule      TEXT,
  notification_id  INTEGER NOT NULL,
  payload_json     TEXT,
  enabled          INTEGER NOT NULL DEFAULT 1,
  created_at       TEXT NOT NULL,
  updated_at       TEXT NOT NULL
);
CREATE INDEX idx_notification_fire ON notification_schedules(fire_at, enabled);

CREATE TABLE goals (
  id            TEXT PRIMARY KEY,
  title         TEXT NOT NULL,
  category      TEXT NOT NULL,
  target_value  REAL NOT NULL,
  current_value REAL NOT NULL DEFAULT 0,
  unit          TEXT,
  deadline      TEXT,
  notes         TEXT,
  created_at    TEXT NOT NULL,
  updated_at    TEXT NOT NULL
);
CREATE INDEX idx_goals_category ON goals(category);

CREATE TABLE savings_contributions (
  id        TEXT PRIMARY KEY,
  goal_id   TEXT NOT NULL REFERENCES goals(id) ON DELETE CASCADE,
  amount_minor INTEGER NOT NULL,
  currency  TEXT NOT NULL DEFAULT 'KES',
  note      TEXT,
  created_at TEXT NOT NULL
);
CREATE INDEX idx_savings_goal ON savings_contributions(goal_id, created_at DESC);

CREATE TABLE subscriptions (
  id             TEXT PRIMARY KEY,
  name           TEXT NOT NULL,
  cost_minor     INTEGER NOT NULL,
  currency       TEXT NOT NULL DEFAULT 'KES',
  billing_frequency TEXT NOT NULL,
  renewal_date   TEXT NOT NULL,
  payment_method TEXT,
  reminder_id    TEXT,
  created_at     TEXT NOT NULL,
  updated_at     TEXT NOT NULL
);

CREATE TABLE emergency_items (
  id         TEXT PRIMARY KEY,
  title      TEXT NOT NULL,
  category   TEXT NOT NULL,
  value      TEXT NOT NULL,
  is_sensitive INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
`;
