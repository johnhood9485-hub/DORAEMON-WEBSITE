-- DORAEMON website D1 schema.
CREATE TABLE IF NOT EXISTS bot_status (
  id INTEGER PRIMARY KEY CHECK (id = 1), online INTEGER NOT NULL DEFAULT 0,
  servers INTEGER NOT NULL DEFAULT 0, users INTEGER NOT NULL DEFAULT 0,
  ping REAL, started_at INTEGER, last_heartbeat INTEGER
);
INSERT OR IGNORE INTO bot_status (id) VALUES (1);

CREATE TABLE IF NOT EXISTS premium_plans (
  id INTEGER PRIMARY KEY AUTOINCREMENT, name TEXT NOT NULL UNIQUE,
  price INTEGER NOT NULL, duration_days INTEGER NOT NULL, active INTEGER NOT NULL DEFAULT 1
);
INSERT OR IGNORE INTO premium_plans (name, price, duration_days) VALUES
  ('Monthly', 19900, 30), ('Quarterly', 49900, 90), ('Yearly', 149900, 365);

CREATE TABLE IF NOT EXISTS premium_subscriptions (
  id INTEGER PRIMARY KEY AUTOINCREMENT, discord_user_id TEXT NOT NULL, guild_id TEXT NOT NULL,
  plan_id INTEGER REFERENCES premium_plans(id), starts_at INTEGER NOT NULL,
  expires_at INTEGER NOT NULL, status TEXT NOT NULL DEFAULT 'active'
);

CREATE TABLE IF NOT EXISTS upi_settings (
  id INTEGER PRIMARY KEY CHECK (id = 1), upi_id TEXT NOT NULL,
  account_name TEXT NOT NULL, qr_image_url TEXT, enabled INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS upi_payments (
  id INTEGER PRIMARY KEY AUTOINCREMENT, order_id TEXT UNIQUE NOT NULL,
  discord_user_id TEXT NOT NULL, guild_id TEXT NOT NULL,
  plan_id INTEGER NOT NULL REFERENCES premium_plans(id), amount INTEGER NOT NULL,
  utr TEXT UNIQUE, status TEXT NOT NULL DEFAULT 'pending', created_at INTEGER NOT NULL,
  verified_at INTEGER, verified_by TEXT
);

CREATE TABLE IF NOT EXISTS admin_users (discord_user_id TEXT PRIMARY KEY);
