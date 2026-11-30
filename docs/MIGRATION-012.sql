-- Mpimpa Hotline build 012 migration: allow road-hazard pin categories.
-- Run ONCE in Cloudflare D1 console (Workers & Pages > D1 > mpimpa > Console) BEFORE or right after deploying build 012.
-- Keeps existing pins, votes and flags.
CREATE TABLE tmp_votes AS SELECT * FROM map_votes;
CREATE TABLE tmp_flags AS SELECT * FROM map_flags;
PRAGMA defer_foreign_keys = ON;
CREATE TABLE map_pins_new (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES map_users(id),
  category TEXT NOT NULL CHECK (category IN ('break_in','hijacking','robbery','suspicious','gbv_response','hazard','outage','roadblock','fire','crash','traffic','pothole','stalled','animals','flood','roadworks','lights_out')),
  ci INTEGER NOT NULL,
  cj INTEGER NOT NULL,
  lat REAL NOT NULL,
  lng REAL NOT NULL,
  tags TEXT NOT NULL DEFAULT '[]',
  created_at INTEGER NOT NULL,
  expires_at INTEGER NOT NULL,
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active','hidden','flagged','removed'))
);
INSERT INTO map_pins_new SELECT id, user_id, category, ci, cj, lat, lng, tags, created_at, expires_at, status FROM map_pins;
DROP TABLE map_pins;
ALTER TABLE map_pins_new RENAME TO map_pins;
CREATE INDEX IF NOT EXISTS pins_geo ON map_pins(status, lat, lng);
CREATE INDEX IF NOT EXISTS pins_cell ON map_pins(category, ci, cj, status);
CREATE INDEX IF NOT EXISTS pins_user ON map_pins(user_id, created_at);
INSERT OR IGNORE INTO map_votes SELECT * FROM tmp_votes;
INSERT OR IGNORE INTO map_flags SELECT * FROM tmp_flags;
DROP TABLE tmp_votes;
DROP TABLE tmp_flags;
