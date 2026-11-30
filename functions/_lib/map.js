// Haibo map API (build 003). Pins are snapped to ~165 m grid cells and carry no free text,
// so a pin can describe an incident in an area but never name a person or a house.

const LAT0 = -35, LAT1 = -22, LNG0 = 16, LNG1 = 33; // South Africa only
const G = 0.0015;                                    // safety pins: grid size in degrees (~165 m), never a house
const G_ROAD = 0.0005;                               // road hazards: ~55 m so a pothole or crash is on the right stretch of road
const FINE = ['crash', 'traffic', 'pothole', 'stalled', 'animals', 'flood', 'roadworks', 'lights_out', 'roadblock', 'hazard'];
const TTL_H = { break_in: 24, hijacking: 12, robbery: 12, suspicious: 6, gbv_response: 3, hazard: 48, outage: 24, roadblock: 6, fire: 6, crash: 4, traffic: 2, pothole: 168, stalled: 3, animals: 4, flood: 12, roadworks: 72, lights_out: 4 };
const TAGS = ['ongoing', 'armed', 'injuries', 'vehicle', 'multiple', 'police_called', 'lane_blocked', 'all_lanes', 'shoulder'];
const A = ['Swift', 'Brave', 'Calm', 'Bright', 'Quiet', 'Kind', 'Steady', 'Sharp', 'Gentle', 'Bold', 'Wise', 'Keen'];
const B = ['Impala', 'Kudu', 'Eagle', 'Baobab', 'Springbok', 'Heron', 'Gecko', 'Protea', 'Ibis', 'Mongoose', 'Sable', 'Oryx'];
const LIMITS = { pins: 5, road: 20, votes: 40, flags: 10 }; // per user per hour
const HOUR = 3600 * 1000;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
const enc = new TextEncoder();
const b64u = buf => btoa(String.fromCharCode(...new Uint8Array(buf))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const minute = () => Math.floor(Date.now() / 60000) * 60000;
const num = v => (typeof v === 'number' && isFinite(v) ? v : typeof v === 'string' && v.trim() !== '' && isFinite(Number(v)) ? Number(v) : NaN);

async function authUser(request, env, H) {
  const m = /^Bearer ([0-9a-f-]{36})\.([A-Za-z0-9_-]{20,64})$/.exec(request.headers.get('authorization') || '');
  if (!m || !UUID.test(m[1])) return null;
  const u = await env.DB.prepare('SELECT id, secret_hash, pseudonym, banned FROM map_users WHERE id = ?').bind(m[1]).first();
  if (!u) return null;
  const h = H.hex(await H.hmac(env.CODE_PEPPER, 'mu:' + m[2]));
  if (!H.timingEq(h, u.secret_hash)) return null;
  return u;
}

// The pins table has a CHECK list of categories. If the live database predates a category, rebuild the table once (atomic batch).
let schemaOk = false;
async function ensureSchema(env) {
  if (schemaOk) return;
  const r = await env.DB.prepare("SELECT sql FROM sqlite_master WHERE type = 'table' AND name = 'map_pins'").first();
  if (r && r.sql && Object.keys(TTL_H).every(k => r.sql.includes("'" + k + "'"))) { schemaOk = true; return; }
  const cats = Object.keys(TTL_H).map(k => "'" + k + "'").join(',');
  const q = x => env.DB.prepare(x);
  try {
    await env.DB.batch([
      q('DROP TABLE IF EXISTS tmp_votes'), q('DROP TABLE IF EXISTS tmp_flags'), q('DROP TABLE IF EXISTS map_pins_new'),
      q('CREATE TABLE tmp_votes AS SELECT * FROM map_votes'), q('CREATE TABLE tmp_flags AS SELECT * FROM map_flags'),
      q('PRAGMA defer_foreign_keys = ON'),
      q("CREATE TABLE map_pins_new (id TEXT PRIMARY KEY, user_id TEXT NOT NULL REFERENCES map_users(id), category TEXT NOT NULL CHECK (category IN (" + cats + ")), ci INTEGER NOT NULL, cj INTEGER NOT NULL, lat REAL NOT NULL, lng REAL NOT NULL, tags TEXT NOT NULL DEFAULT '[]', created_at INTEGER NOT NULL, expires_at INTEGER NOT NULL, status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active','hidden','flagged','removed')))"),
      q('INSERT INTO map_pins_new SELECT id, user_id, category, ci, cj, lat, lng, tags, created_at, expires_at, status FROM map_pins'),
      q('DROP TABLE map_pins'), q('ALTER TABLE map_pins_new RENAME TO map_pins'),
      q('CREATE INDEX IF NOT EXISTS pins_geo ON map_pins(status, lat, lng)'), q('CREATE INDEX IF NOT EXISTS pins_cell ON map_pins(category, ci, cj, status)'), q('CREATE INDEX IF NOT EXISTS pins_user ON map_pins(user_id, created_at)'),
      q('INSERT OR IGNORE INTO map_votes SELECT * FROM tmp_votes'), q('INSERT OR IGNORE INTO map_flags SELECT * FROM tmp_flags'),
      q('DROP TABLE tmp_votes'), q('DROP TABLE tmp_flags')
    ]);
    schemaOk = true;
  } catch (e) { console.error('schema_upgrade_failed', e && e.message); }
}

async function overLimit(env, table, col, userId, limit) {
  const r = await env.DB.prepare('SELECT COUNT(*) AS n FROM ' + table + ' WHERE user_id = ? AND ' + col + ' > ?').bind(userId, Date.now() - HOUR).first();
  return r.n >= limit;
}

async function join(request, env, H) {
  const b = await H.readJson(request);
  if (!b || typeof b.ts !== 'string' || typeof b.nonce !== 'string' || b.nonce.length > 32 || !/^\d{10,16}$/.test(b.ts)) return H.fail('bad_request');
  if (Math.abs(Date.now() - Number(b.ts)) > 7200000) return H.fail('invalid_time');
  const h = new Uint8Array(await crypto.subtle.digest('SHA-256', enc.encode('join:' + b.ts + ':' + b.nonce)));
  if (h[0] !== 0 || (h[1] & 252) !== 0) return H.fail('invalid_pow');
  try { await env.DB.prepare('INSERT INTO used_pow (hash, ts) VALUES (?, ?)').bind(H.hex(h), Date.now()).run(); }
  catch (_) { return H.fail('replay', 409); }

  const id = crypto.randomUUID();
  const secret = b64u(crypto.getRandomValues(new Uint8Array(24)));
  const r = crypto.getRandomValues(new Uint8Array(3));
  const pseudonym = A[r[0] % A.length] + ' ' + B[r[1] % B.length] + ' ' + (10 + (r[2] % 90));
  await env.DB.prepare('INSERT INTO map_users (id, secret_hash, pseudonym, created_day) VALUES (?, ?, ?, ?)')
    .bind(id, H.hex(await H.hmac(env.CODE_PEPPER, 'mu:' + secret)), pseudonym, new Date().toISOString().slice(0, 10)).run();
  return H.json({ token: id + '.' + secret, pseudonym });
}

function shape(p, me) {
  const c = p.c || 0, g = p.g || 0;
  return {
    id: p.id, category: p.category, lat: p.lat, lng: p.lng, tags: JSON.parse(p.tags || '[]'),
    created_at: p.created_at, expires_at: p.expires_at,
    confirms: c, gone: g, confirmed: c >= 2, mine: p.user_id === me.id,
    my_vote: p.my_vote === null || p.my_vote === undefined ? null : (p.my_vote ? 'confirm' : 'gone')
  };
}

async function listPins(request, env, H, me) {
  const u = new URL(request.url);
  const s = num(u.searchParams.get('south')), w = num(u.searchParams.get('west')), n = num(u.searchParams.get('north')), e = num(u.searchParams.get('east'));
  if ([s, w, n, e].some(isNaN) || n <= s || e <= w) return H.fail('bad_bounds');
  if (n - s > 0.6 || e - w > 0.8) return H.fail('too_wide');
  const { results } = await env.DB.prepare(
    'SELECT p.id, p.user_id, p.category, p.lat, p.lng, p.tags, p.created_at, p.expires_at, ' +
    '(SELECT COUNT(*) FROM map_votes v WHERE v.pin_id = p.id AND v.vote = 1) AS c, ' +
    '(SELECT COUNT(*) FROM map_votes v WHERE v.pin_id = p.id AND v.vote = 0) AS g, ' +
    '(SELECT vote FROM map_votes v WHERE v.pin_id = p.id AND v.user_id = ?) AS my_vote ' +
    "FROM map_pins p WHERE p.status = 'active' AND p.expires_at > ? AND p.lat BETWEEN ? AND ? AND p.lng BETWEEN ? AND ? " +
    'ORDER BY p.created_at DESC LIMIT 250'
  ).bind(me.id, Date.now(), s, n, w, e).all();
  return H.json({ pins: results.map(p => shape(p, me)), now: Date.now() });
}

async function createPin(request, env, H, me) {
  await ensureSchema(env);
  const b = await H.readJson(request);
  if (!b || !(b.category in TTL_H)) return H.fail('invalid_category');
  const lat = num(b.lat), lng = num(b.lng);
  if (isNaN(lat) || isNaN(lng) || lat < LAT0 || lat > LAT1 || lng < LNG0 || lng > LNG1) return H.fail('out_of_area');
  const tags = Array.isArray(b.tags) ? [...new Set(b.tags)].filter(t => TAGS.includes(t)).slice(0, 3) : [];
  const fine = FINE.includes(b.category); // road reports have a higher hourly cap than safety pins, so a passenger can report a whole trip
  const used = await env.DB.prepare('SELECT COUNT(*) AS n FROM map_pins WHERE user_id = ? AND created_at > ? AND category ' + (fine ? '' : 'NOT ') + 'IN (' + FINE.map(() => '?').join(',') + ')').bind(me.id, Date.now() - HOUR, ...FINE).first();
  if (used.n >= (fine ? LIMITS.road : LIMITS.pins)) return H.fail('rate_limited', 429);

  const g = FINE.includes(b.category) ? G_ROAD : G;
  const ci = Math.floor(lat / g), cj = Math.floor(lng / g);
  const now = Date.now();
  const dup = await env.DB.prepare(
    "SELECT id FROM map_pins WHERE status = 'active' AND category = ? AND ci = ? AND cj = ? AND expires_at > ? AND created_at > ? LIMIT 1"
  ).bind(b.category, ci, cj, now, now - 2 * HOUR).first();
  if (dup) { // same kind of incident already pinned here: count it as a confirmation instead of a second pin
    await env.DB.prepare('INSERT OR IGNORE INTO map_votes (pin_id, user_id, vote, ts) VALUES (?, ?, 1, ?)').bind(dup.id, me.id, now).run();
    return H.json({ id: dup.id, merged: true });
  }
  const id = crypto.randomUUID();
  const created = minute();
  await env.DB.prepare('INSERT INTO map_pins (id, user_id, category, ci, cj, lat, lng, tags, created_at, expires_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)')
    .bind(id, me.id, b.category, ci, cj, (ci + 0.5) * g, (cj + 0.5) * g, JSON.stringify(tags), created, created + TTL_H[b.category] * HOUR).run();
  return H.json({ id, merged: false });
}

async function votePin(request, env, H, me, id) {
  const b = await H.readJson(request);
  if (!b || !['confirm', 'gone'].includes(b.v)) return H.fail('bad_request');
  const p = await env.DB.prepare("SELECT id, user_id, category, created_at, expires_at FROM map_pins WHERE id = ? AND status = 'active'").bind(id).first();
  if (!p) return H.fail('not_found', 404);
  if (p.user_id === me.id) return H.fail('own_pin', 403);
  if (await overLimit(env, 'map_votes', 'ts', me.id, LIMITS.votes)) return H.fail('rate_limited', 429);
  const now = Date.now(), v = b.v === 'confirm' ? 1 : 0;
  await env.DB.prepare('INSERT INTO map_votes (pin_id, user_id, vote, ts) VALUES (?, ?, ?, ?) ON CONFLICT(pin_id, user_id) DO UPDATE SET vote = excluded.vote, ts = excluded.ts')
    .bind(id, me.id, v, now).run();
  const t = await env.DB.prepare('SELECT SUM(vote = 1) AS c, SUM(vote = 0) AS g FROM map_votes WHERE pin_id = ?').bind(id).first();
  const c = t.c || 0, g = t.g || 0;
  if (g >= 3 && g > c) {
    await env.DB.prepare("UPDATE map_pins SET status = 'hidden' WHERE id = ?").bind(id).run();
  } else if (v === 1) { // "still there" keeps a live incident on the map a little longer, capped at 2x its normal life
    const ttl = TTL_H[p.category] * HOUR;
    const ext = Math.min(p.created_at + 2 * ttl, Math.max(p.expires_at, now + ttl / 2));
    await env.DB.prepare('UPDATE map_pins SET expires_at = ? WHERE id = ?').bind(ext, id).run();
  }
  return H.json({ ok: true, confirms: c, gone: g });
}

async function flagPin(env, H, me, id) {
  const p = await env.DB.prepare("SELECT id FROM map_pins WHERE id = ? AND status = 'active'").bind(id).first();
  if (!p) return H.fail('not_found', 404);
  if (await overLimit(env, 'map_flags', 'ts', me.id, LIMITS.flags)) return H.fail('rate_limited', 429);
  await env.DB.prepare('INSERT OR IGNORE INTO map_flags (pin_id, user_id, ts) VALUES (?, ?, ?)').bind(id, me.id, Date.now()).run();
  const f = await env.DB.prepare('SELECT COUNT(*) AS n FROM map_flags WHERE pin_id = ?').bind(id).first();
  if (f.n >= 3) await env.DB.prepare("UPDATE map_pins SET status = 'flagged' WHERE id = ?").bind(id).run(); // hidden until a moderator looks
  return H.json({ ok: true });
}

export async function handleMap(request, env, path, H) {
  const m = request.method;
  if (path === '/join' && m === 'POST') return join(request, env, H);
  const me = await authUser(request, env, H);
  // Reading the map needs no account: guests see the same coarse pins, just without "mine" or their votes.
  if (path === '/pins' && m === 'GET' && (!me || !me.banned)) return listPins(request, env, H, me || { id: '', banned: 0 });
  if (!me) return H.fail('unauthorised', 401);
  if (me.banned) return H.fail('banned', 403);
  let x;
  if (path === '/me' && m === 'GET') return H.json({ pseudonym: me.pseudonym });
  if (path === '/pins' && m === 'GET') return listPins(request, env, H, me);
  if (path === '/pins' && m === 'POST') return createPin(request, env, H, me);
  if ((x = path.match(/^\/pins\/([0-9a-f-]{36})\/vote$/)) && m === 'POST') return votePin(request, env, H, me, x[1]);
  if ((x = path.match(/^\/pins\/([0-9a-f-]{36})\/flag$/)) && m === 'POST') return flagPin(env, H, me, x[1]);
  return H.fail('not_found', 404);
}

/* ---------- moderation (called only after a screener session is verified) ---------- */
export async function handleMapAdmin(request, env, sub, method, H) {
  let x;
  if (sub === '/pins' && method === 'GET') {
    const st = new URL(request.url).searchParams.get('status') || 'flagged';
    if (!['active', 'hidden', 'flagged', 'removed'].includes(st)) return H.fail('invalid');
    const { results } = await env.DB.prepare(
      'SELECT p.id, p.category, p.lat, p.lng, p.tags, p.created_at, p.status, p.user_id, u.pseudonym, u.banned, ' +
      '(SELECT COUNT(*) FROM map_flags f WHERE f.pin_id = p.id) AS flags, ' +
      '(SELECT COUNT(*) FROM map_votes v WHERE v.pin_id = p.id AND v.vote = 1) AS confirms, ' +
      '(SELECT COUNT(*) FROM map_votes v WHERE v.pin_id = p.id AND v.vote = 0) AS gone ' +
      'FROM map_pins p JOIN map_users u ON u.id = p.user_id WHERE p.status = ? ORDER BY p.created_at DESC LIMIT 100'
    ).bind(st).all();
    return H.json({ pins: results.map(r => ({ ...r, tags: JSON.parse(r.tags || '[]'), banned: !!r.banned })) });
  }
  if ((x = sub.match(/^\/pins\/([0-9a-f-]{36})$/)) && method === 'POST') {
    const b = await H.readJson(request);
    if (!b || !['active', 'removed'].includes(b.status)) return H.fail('invalid');
    if (b.status === 'active') await env.DB.prepare('DELETE FROM map_flags WHERE pin_id = ?').bind(x[1]).run();
    await env.DB.prepare('UPDATE map_pins SET status = ? WHERE id = ?').bind(b.status, x[1]).run();
    return H.json({ ok: true });
  }
  if ((x = sub.match(/^\/users\/([0-9a-f-]{36})\/ban$/)) && method === 'POST') {
    await env.DB.prepare('UPDATE map_users SET banned = 1 WHERE id = ?').bind(x[1]).run();
    await env.DB.prepare("UPDATE map_pins SET status = 'removed' WHERE user_id = ? AND status IN ('active','flagged','hidden')").bind(x[1]).run();
    return H.json({ ok: true });
  }
  return H.fail('not_found', 404);
}
