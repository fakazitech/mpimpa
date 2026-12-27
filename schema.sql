-- Spottaz D1 schema (build 002). Run once in the D1 console.
CREATE TABLE IF NOT EXISTS tips (
  id TEXT PRIMARY KEY,
  code_hash TEXT NOT NULL UNIQUE,
  category TEXT NOT NULL CHECK (category IN ('drugs','trafficking','fake_docs','corrupt_police','corrupt_govt','building_hijack','violent_crime','gbv_sexual','child_protection','cover_up','illegal_trading','other')),
  description TEXT NOT NULL CHECK (length(description) BETWEEN 20 AND 4000),
  area TEXT,
  address TEXT,
  when_text TEXT,
  language TEXT,
  evidence TEXT NOT NULL DEFAULT '[]',
  source TEXT NOT NULL DEFAULT 'app' CHECK (source IN ('app','helpline')),
  status TEXT NOT NULL DEFAULT 'new' CHECK (status IN ('new','screening','needs_info','referred','closed','rejected')),
  referred_to TEXT,
  screener_notes TEXT,
  public_reply TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS tips_status_created ON tips(status, created_at DESC);

CREATE TABLE IF NOT EXISTS tip_messages (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  tip_id TEXT NOT NULL REFERENCES tips(id) ON DELETE CASCADE,
  from_reporter INTEGER NOT NULL,
  body TEXT NOT NULL CHECK (length(body) BETWEEN 1 AND 2000),
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS msgs_tip ON tip_messages(tip_id, id);

CREATE TABLE IF NOT EXISTS screeners (
  id TEXT PRIMARY KEY,
  email TEXT NOT NULL UNIQUE,
  pw_hash TEXT NOT NULL,
  salt TEXT NOT NULL,
  role TEXT NOT NULL DEFAULT 'screener' CHECK (role IN ('screener','admin')),
  failed INTEGER NOT NULL DEFAULT 0,
  locked_until INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS used_pow (
  hash TEXT PRIMARY KEY,
  ts INTEGER NOT NULL
);

-- ===== Build 003: neighbourhood map (safe to re-run) =====
CREATE TABLE IF NOT EXISTS map_users (
  id TEXT PRIMARY KEY,
  secret_hash TEXT NOT NULL,
  pseudonym TEXT NOT NULL,
  created_day TEXT NOT NULL,
  banned INTEGER NOT NULL DEFAULT 0
);
CREATE TABLE IF NOT EXISTS map_pins (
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
CREATE INDEX IF NOT EXISTS pins_geo ON map_pins(status, lat, lng);
CREATE INDEX IF NOT EXISTS pins_cell ON map_pins(category, ci, cj, status);
CREATE INDEX IF NOT EXISTS pins_user ON map_pins(user_id, created_at);
CREATE TABLE IF NOT EXISTS map_votes (
  pin_id TEXT NOT NULL REFERENCES map_pins(id) ON DELETE CASCADE,
  user_id TEXT NOT NULL,
  vote INTEGER NOT NULL,
  ts INTEGER NOT NULL,
  PRIMARY KEY (pin_id, user_id)
);
CREATE INDEX IF NOT EXISTS votes_user ON map_votes(user_id, ts);
CREATE TABLE IF NOT EXISTS map_flags (
  pin_id TEXT NOT NULL REFERENCES map_pins(id) ON DELETE CASCADE,
  user_id TEXT NOT NULL,
  ts INTEGER NOT NULL,
  PRIMARY KEY (pin_id, user_id)
);
