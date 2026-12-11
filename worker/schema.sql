-- Datenbank für Besucherzähler und Gästebuch (Cloudflare D1).
-- Einspielen: npx wrangler d1 execute gaestebuch --remote --file=schema.sql

CREATE TABLE IF NOT EXISTS counters (
  name TEXT PRIMARY KEY,
  value INTEGER NOT NULL DEFAULT 0
);

INSERT OR IGNORE INTO counters (name, value) VALUES ('visits', 0);

CREATE TABLE IF NOT EXISTS messages (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT,
  text TEXT NOT NULL,
  -- pending: wartet auf Freigabe, approved: steht auf der Website. Abgelehnte werden gelöscht.
  status TEXT NOT NULL DEFAULT 'pending',
  created_at INTEGER NOT NULL,
  approved_at INTEGER
);

CREATE INDEX IF NOT EXISTS messages_status ON messages (status, created_at);

-- Nur für das Limit "höchstens 3 Nachrichten pro Stunde": gesalzener Hash der IP, wird nach einer Stunde gelöscht.
CREATE TABLE IF NOT EXISTS submissions (
  ip_hash TEXT NOT NULL,
  created_at INTEGER NOT NULL
);

CREATE INDEX IF NOT EXISTS submissions_ip ON submissions (ip_hash, created_at);

-- Nur für das Limit "höchstens 30 gezählte Aufrufe pro Stunde": gesalzener Hash der IP, wird nach einer Stunde gelöscht.
CREATE TABLE IF NOT EXISTS visit_log (
  ip_hash TEXT NOT NULL,
  created_at INTEGER NOT NULL
);

CREATE INDEX IF NOT EXISTS visit_log_ip ON visit_log (ip_hash, created_at);
