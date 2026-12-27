// Spottaz map API (build 003). Pins are snapped to ~165 m grid cells and carry no free text,
// so a pin can describe an incident in an area but never name a person or a house.

const LAT0 = -35, LAT1 = -22, LNG0 = 16, LNG1 = 33; // South Africa only
const G = 0.0015;                                    // safety pins: grid size in degrees (~165 m), never a house
const G_ROAD = 0.0005;                               // road hazards: ~55 m so a pothole or crash is on the right stretch of road
const FINE = ['crash', 'speedtrap', 'traffic', 'pothole', 'stalled', 'animals', 'flood', 'roadworks', 'lights_out', 'roadblock', 'stoning', 'hazard'];
// How long a report stays on the map (hours), modelled on crowd-sourced traffic and safety apps: fast-moving things (traffic, crashes, stalled cars, animals) fade in hours;
// crime and hazards last about a day; things that stay until fixed (potholes, roadworks) last a week. Each 'still there' extends it by half again, to at most double; three 'not there' votes hide it early.
const TTL_H = { break_in: 24, hijacking: 12, robbery: 12, suspicious: 4, gbv_response: 3, hazard: 24, outage: 12, roadblock: 6, stoning: 4, riot: 8, storm: 6, fire: 6, crash: 3, traffic: 1, pothole: 168, stalled: 2, animals: 2, flood: 24, roadworks: 168, lights_out: 12, speedtrap: 3 };
const TAGS = ['ongoing', 'armed', 'injuries', 'vehicle', 'multiple', 'police_called', 'lane_blocked', 'all_lanes', 'shoulder'];
const A = ['Swift', 'Brave', 'Calm', 'Bright', 'Quiet', 'Kind', 'Steady', 'Sharp', 'Gentle', 'Bold', 'Wise', 'Keen'];
const B = ['Impala', 'Kudu', 'Eagle', 'Baobab', 'Springbok', 'Heron', 'Gecko', 'Protea', 'Ibis', 'Mongoose', 'Sable', 'Oryx'];
const LIMITS = { pins: 5, road: 20, votes: 40, flags: 10 }; // per user per hour
const HOUR = 3600 * 1000;
const STAGES = ['submitted', 'verified', 'acknowledged', 'in_progress', 'resolved']; // submitted/verified are automatic (2+ neighbours confirm); the rest are set by moderators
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
    schemaOk = true; noteOk = false; // the rebuild drops note/stage columns, so every warm isolate must add them back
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
    id: p.id, category: p.category, lat: p.lat, lng: p.lng, tags: JSON.parse(p.tags || '[]'), note: p.note || null,
    created_at: p.created_at, expires_at: p.expires_at, media: p.mc || 0,
    stage: STAGES.includes(p.stage) ? p.stage : (c >= 2 ? 'verified' : 'submitted'), stage_ts: p.stage_ts || null,
    confirms: c, gone: g, confirmed: c >= 2, mine: p.user_id === me.id,
    my_vote: p.my_vote === null || p.my_vote === undefined ? null : (p.my_vote ? 'confirm' : 'gone')
  };
}

let noteOk = false;
async function ensureNote(env) {
  if (noteOk) return;
  for (const col of ['note TEXT', 'stage TEXT', 'stage_ts INTEGER']) {
    try { await env.DB.prepare('ALTER TABLE map_pins ADD COLUMN ' + col).run(); } catch (e) { if (!/duplicate|already/i.test(String(e && e.message))) throw e; }
  }
  noteOk = true;
}
const cleanNote = v => { const t = scrub(String(v || '').slice(0, 300)).text.slice(0, 140); return t || null; };

// Every report of one legend type around a point from the last 30 days, expired ones included, so shaded areas can be explained.
async function areaReports(request, env, H, me) {
  await ensureMedia(env); await ensureNote(env);
  const u = new URL(request.url), b = areaBox(u), ks = HS_GROUP[u.searchParams.get('g')]; if (!b || !ks) return H.fail('bad_area');
  const { results } = await env.DB.prepare(
    'SELECT p.id, p.user_id, p.category, p.lat, p.lng, p.tags, p.note, p.stage, p.stage_ts, p.created_at, p.expires_at, ' +
    '(SELECT COUNT(*) FROM map_votes v WHERE v.pin_id = p.id AND v.vote = 1) AS c, (SELECT COUNT(*) FROM map_votes v WHERE v.pin_id = p.id AND v.vote = 0) AS g, ' +
    '(SELECT COUNT(*) FROM map_media mm WHERE mm.pin_id = p.id) AS mc, (SELECT vote FROM map_votes v WHERE v.pin_id = p.id AND v.user_id = ?) AS my_vote ' +
    "FROM map_pins p WHERE p.status = 'active' AND p.created_at >= ? AND p.category IN (" + ks.map(() => '?').join(',') + ') AND p.lat BETWEEN ? AND ? AND p.lng BETWEEN ? AND ? ORDER BY p.created_at DESC LIMIT 400'
  ).bind(me.id, Date.now() - 30 * 24 * HOUR, ...ks, b.s, b.n, b.w, b.e).all();
  const rad = x => x * Math.PI / 180;
  const near = results.filter(p => { const a = Math.sin(rad(p.lat - b.la) / 2) ** 2 + Math.cos(rad(b.la)) * Math.cos(rad(p.lat)) * Math.sin(rad(p.lng - b.ln) / 2) ** 2; return 12742 * Math.asin(Math.sqrt(a)) <= b.km; }).slice(0, 120);
  return H.json({ pins: near.map(p => shape(p, me)), now: Date.now() });
}

async function listPins(request, env, H, me) {
  await ensureMedia(env); await ensureNote(env);
  const u = new URL(request.url);
  const s = num(u.searchParams.get('south')), w = num(u.searchParams.get('west')), n = num(u.searchParams.get('north')), e = num(u.searchParams.get('east'));
  if ([s, w, n, e].some(isNaN) || n <= s || e <= w) return H.fail('bad_bounds');
  if (n - s > 0.6 || e - w > 0.8) return H.fail('too_wide');
  const { results } = await env.DB.prepare(
    'SELECT p.id, p.user_id, p.category, p.lat, p.lng, p.tags, p.note, p.stage, p.stage_ts, p.created_at, p.expires_at, ' +
    '(SELECT COUNT(*) FROM map_votes v WHERE v.pin_id = p.id AND v.vote = 1) AS c, ' +
    '(SELECT COUNT(*) FROM map_votes v WHERE v.pin_id = p.id AND v.vote = 0) AS g, ' +
    '(SELECT COUNT(*) FROM map_media mm WHERE mm.pin_id = p.id) AS mc, ' +
    '(SELECT vote FROM map_votes v WHERE v.pin_id = p.id AND v.user_id = ?) AS my_vote ' +
    "FROM map_pins p WHERE p.status = 'active' AND (p.stage IS NULL OR p.stage != 'resolved') AND p.expires_at > ? AND p.lat BETWEEN ? AND ? AND p.lng BETWEEN ? AND ? " +
    'ORDER BY p.created_at DESC LIMIT 250'
  ).bind(me.id, Date.now(), s, n, w, e).all();
  return H.json({ pins: results.map(p => shape(p, me)), now: Date.now() });
}

async function createPin(request, env, H, me, wu) {
  await ensureSchema(env); await ensureNote(env);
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
  const ins = () => env.DB.prepare('INSERT INTO map_pins (id, user_id, category, ci, cj, lat, lng, tags, note, created_at, expires_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)')
    .bind(id, me.id, b.category, ci, cj, (ci + 0.5) * g, (cj + 0.5) * g, JSON.stringify(tags), cleanNote(b.note), created, created + TTL_H[b.category] * HOUR).run();
  try { await ins(); } catch (e) { if (!/no such column|has no column/i.test(String(e && e.message))) throw e; noteOk = false; await ensureNote(env); await ins(); }
  { const job = notifyPin(env, { category: b.category, lat: (ci + 0.5) * g, lng: (cj + 0.5) * g }).catch(() => {}); wu ? wu(job) : void job; }
  { const job = forwardPin(env, { id, category: b.category, lat: (ci + 0.5) * g, lng: (cj + 0.5) * g, created_at: created }).catch(() => {}); wu ? wu(job) : void job; }
  const alerted = await countNear(env, { category: b.category, lat: (ci + 0.5) * g, lng: (cj + 0.5) * g });
  return H.json({ id, merged: false, alerted, lat: (ci + 0.5) * g, lng: (cj + 0.5) * g, created_at: created, expires_at: created + TTL_H[b.category] * HOUR });
}


/* the reporter can add detail after the one-tap report, or undo it */
async function editPin(request, env, H, me, id) {
  await ensureNote(env);
  const own = await env.DB.prepare('SELECT id FROM map_pins WHERE id = ? AND user_id = ?').bind(id, me.id).first();
  if (!own) return H.fail('not_found', 404);
  const b = await H.readJson(request) || {};
  const tags = Array.isArray(b.tags) ? [...new Set(b.tags)].filter(t => TAGS.includes(t)).slice(0, 3) : [];
  if (typeof b.category === 'string' && TTL_H[b.category]) {
    const cur = await env.DB.prepare('SELECT created_at FROM map_pins WHERE id = ?').bind(id).first();
    await env.DB.prepare('UPDATE map_pins SET category = ?, expires_at = ? WHERE id = ?').bind(b.category, cur.created_at + TTL_H[b.category] * HOUR, id).run();
  } else if (b.category !== undefined) return H.fail('invalid');
  await env.DB.prepare('UPDATE map_pins SET tags = ?, note = ? WHERE id = ?').bind(JSON.stringify(tags), cleanNote(b.note), id).run();
  return H.json({ ok: true });
}
async function movePin(request, env, H, me, id) { // the reporter can nudge their own pin for 30 minutes, up to 600 m
  const b = await H.readJson(request) || {}, lat = num(b.lat), lng = num(b.lng);
  if (isNaN(lat) || isNaN(lng) || lat < LAT0 || lat > LAT1 || lng < LNG0 || lng > LNG1) return H.fail('out_of_area');
  const p = await env.DB.prepare("SELECT category, lat, lng FROM map_pins WHERE id = ? AND user_id = ? AND status = 'active' AND created_at > ?").bind(id, me.id, Date.now() - 30 * 60000).first();
  if (!p) return H.fail('not_found', 404);
  const rad = x => x * Math.PI / 180, a = Math.sin(rad(lat - p.lat) / 2) ** 2 + Math.cos(rad(p.lat)) * Math.cos(rad(lat)) * Math.sin(rad(lng - p.lng) / 2) ** 2;
  if (12742 * Math.asin(Math.sqrt(a)) > 3) return H.fail('too_far');
  const g = FINE.includes(p.category) ? G_ROAD : G, ci = Math.floor(lat / g), cj = Math.floor(lng / g), la = (ci + 0.5) * g, ln = (cj + 0.5) * g;
  await env.DB.prepare('UPDATE map_pins SET lat = ?, lng = ?, ci = ?, cj = ? WHERE id = ?').bind(la, ln, ci, cj, id).run();
  return H.json({ ok: true, lat: la, lng: ln });
}
async function undoPin(env, H, me, id) {
  await ensureMedia(env);
  const own = await env.DB.prepare('SELECT id FROM map_pins WHERE id = ? AND user_id = ? AND created_at > ?').bind(id, me.id, Date.now() - 10 * 60000).first();
  if (!own) return H.fail('not_found', 404);
  await purgeMedia(env, 'pin_id = ?', id);
  await env.DB.batch([env.DB.prepare('DELETE FROM map_votes WHERE pin_id = ?').bind(id), env.DB.prepare('DELETE FROM map_flags WHERE pin_id = ?').bind(id), env.DB.prepare('DELETE FROM map_pins WHERE id = ?').bind(id)]);
  return H.json({ ok: true });
}

/* ---------- photos and voice notes on a report ----------
   Photos are re-encoded on the phone (no camera or GPS data). Files are only shown to signed-in members,
   are removed when the pin expires or is flagged, and are never served from a guessable public address. */
const MEDIA_MAX = { photo: 600 * 1024, audio: 1536 * 1024 }, MEDIA_PER_PIN = 3;
let mediaOk = false;
async function ensureMedia(env) {
  if (mediaOk) return;
  await env.DB.prepare('CREATE TABLE IF NOT EXISTS map_media (id TEXT PRIMARY KEY, pin_id TEXT NOT NULL, user_id TEXT NOT NULL, kind TEXT NOT NULL, mime TEXT NOT NULL, bytes INTEGER NOT NULL, ts INTEGER NOT NULL)').run();
  await env.DB.prepare('CREATE INDEX IF NOT EXISTS map_media_pin ON map_media (pin_id)').run();
  mediaOk = true;
}
function sniff(u8) {
  const a = (...b) => b.every((x, i) => u8[i] === x), at = (o, str) => [...str].every((c, i) => u8[o + i] === c.charCodeAt(0));
  if (a(0xFF, 0xD8, 0xFF)) return ['photo', 'image/jpeg'];
  if (a(0x1A, 0x45, 0xDF, 0xA3)) return ['audio', 'audio/webm'];
  if (at(4, 'ftyp')) return ['audio', 'audio/mp4'];
  if (at(0, 'OggS')) return ['audio', 'audio/ogg'];
  if (at(0, 'RIFF') && at(8, 'WAVE')) return ['audio', 'audio/wav'];
  if (at(0, 'ID3') || (u8[0] === 0xFF && (u8[1] & 0xE0) === 0xE0)) return ['audio', 'audio/mpeg'];
  return null;
}
async function purgeMedia(env, where, ...args) {
  const { results } = await env.DB.prepare('SELECT id FROM map_media WHERE ' + where + ' LIMIT 40').bind(...args).all();
  for (const r of results) { try { await env.EVIDENCE.delete('pin/' + r.id); } catch (_) {} }
  if (results.length) await env.DB.prepare('DELETE FROM map_media WHERE id IN (' + results.map(() => '?').join(',') + ')').bind(...results.map(r => r.id)).run();
}
async function addMedia(request, env, H, me, pinId) {
  await ensureMedia(env);
  const pin = await env.DB.prepare("SELECT id, user_id, created_at, expires_at FROM map_pins WHERE id = ? AND status = 'active'").bind(pinId).first();
  if (!pin || pin.user_id !== me.id) return H.fail('not_found', 404);
  if (Date.now() - pin.created_at > 60 * 60000) return H.fail('too_late', 409);
  if (+(request.headers.get('content-length') || 0) > 4 * 1024 * 1024) return H.fail('too_big', 413);
  let fd; try { fd = await request.formData(); } catch (_) { return H.fail('bad_form'); }
  const files = fd.getAll('file').filter(f => f && typeof f === 'object' && typeof f.arrayBuffer === 'function').slice(0, MEDIA_PER_PIN);
  const have = await env.DB.prepare('SELECT kind FROM map_media WHERE pin_id = ?').bind(pinId).all();
  let photos = have.results.filter(r => r.kind === 'photo').length, audio = have.results.filter(r => r.kind === 'audio').length, saved = 0;
  for (const f of files) {
    if (f.size < 64 || f.size > MEDIA_MAX.audio) continue;
    const buf = await f.arrayBuffer(), t = sniff(new Uint8Array(buf.slice(0, 16)));
    if (!t || buf.byteLength > MEDIA_MAX[t[0]]) continue;
    if (t[0] === 'photo' ? photos >= 2 : audio >= 1) continue;
    const id = crypto.randomUUID();
    await env.EVIDENCE.put('pin/' + id, buf, { httpMetadata: { contentType: t[1] } });
    await env.DB.prepare('INSERT INTO map_media (id, pin_id, user_id, kind, mime, bytes, ts) VALUES (?, ?, ?, ?, ?, ?, ?)').bind(id, pinId, me.id, t[0], t[1], buf.byteLength, Date.now()).run();
    t[0] === 'photo' ? photos++ : audio++; saved++;
  }
  purgeMedia(env, 'pin_id IN (SELECT id FROM map_pins WHERE expires_at < ? OR status != ?)', Date.now(), 'active').catch(() => {});
  return H.json({ saved });
}
async function listMedia(env, H, pinId) {
  await ensureMedia(env);
  const pin = await env.DB.prepare("SELECT id FROM map_pins WHERE id = ? AND status = 'active' AND expires_at > ?").bind(pinId, Date.now()).first();
  if (!pin) return H.json({ media: [] });
  const { results } = await env.DB.prepare('SELECT id, kind, mime FROM map_media WHERE pin_id = ? ORDER BY ts').bind(pinId).all();
  return H.json({ media: results });
}
async function getMedia(env, H, id) {
  await ensureMedia(env);
  const m = await env.DB.prepare("SELECT m.mime FROM map_media m JOIN map_pins p ON p.id = m.pin_id WHERE m.id = ? AND p.status = 'active' AND p.expires_at > ?").bind(id, Date.now()).first();
  if (!m) return H.fail('not_found', 404);
  const o = await env.EVIDENCE.get('pin/' + id);
  if (!o) return H.fail('not_found', 404);
  return new Response(o.body, { headers: { 'content-type': m.mime, 'cache-control': 'private, no-store', 'x-content-type-options': 'nosniff', 'content-disposition': 'inline', 'content-security-policy': "default-src 'none'" } });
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
  if (v === 1 && [1, 3, 10].includes(c)) await notify(env, p.user_id, 'vote', id, c === 1 ? 'Thank you: a neighbour confirmed your ' + p.category.replace(/_/g, ' ') + ' report. You helped keep the street informed.' : 'Thank you: ' + c + ' neighbours confirmed your ' + p.category.replace(/_/g, ' ') + ' report.');
  if (g >= 3 && g > c) await notify(env, p.user_id, 'vote', id, 'Your ' + p.category.replace(/_/g, ' ') + ' report was hidden after neighbours said it is not there.');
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

import { pushRoutes, notifyPin, notifyArea, countNear } from './push.js';
import { getCtl, publicCtl, blocked } from './ops.js';
import { credRoutes, notify } from './cred.js';
import { chatRoutes, chatAdmin } from './chat.js';
import { sponsorRoutes, sponsorAdmin } from './sponsors.js';
import { forwardPin, partnerAdmin } from './partners.js';
import { scrub, aliasFor } from './text.js';

/* ---------- build 034: community feed, comments, trends. Every public pin is a feed post; posts carry no names. ---------- */
let comOk = false;
async function ensureComments(env) {
  if (comOk) return;
  await env.DB.prepare('CREATE TABLE IF NOT EXISTS map_comments (id TEXT PRIMARY KEY, pin_id TEXT NOT NULL, user_id TEXT NOT NULL, text TEXT NOT NULL, ts INTEGER NOT NULL, status TEXT NOT NULL DEFAULT \'ok\')').run();
  await env.DB.prepare('CREATE INDEX IF NOT EXISTS com_pin ON map_comments(pin_id, ts)').run();
  comOk = true;
}
function areaBox(u) {
  const la = num(u.searchParams.get('lat')), ln = num(u.searchParams.get('lng')); let km = num(u.searchParams.get('km'));
  if (isNaN(la) || isNaN(ln) || la < LAT0 || la > LAT1 || ln < LNG0 || ln > LNG1) return null;
  km = isNaN(km) ? 15 : Math.min(1600, Math.max(5, km));
  const dla = km / 111, dln = km / (111 * Math.cos(la * Math.PI / 180));
  return { s: la - dla, n: la + dla, w: ln - dln, e: ln + dln, la, ln, km };
}
const periodMs = u => { const d = num(u.searchParams.get('days')); return (isNaN(d) ? 7 : Math.min(30, Math.max(1, Math.round(d)))) * 24 * HOUR; };
const hav = (a, b, c, d) => { const r = x => x * Math.PI / 180, k = Math.sin(r(c - a) / 2) ** 2 + Math.cos(r(a)) * Math.cos(r(c)) * Math.sin(r(d - b) / 2) ** 2; return 12742 * Math.asin(Math.sqrt(k)); };


// Area risk: the last 30 days of reports counted in ~550 m cells, per kind of problem. 3+ reports shades a cell, 6+ shades it darker.
const HS_GROUP = { crime: ['break_in', 'hijacking', 'robbery', 'suspicious', 'gbv_response'], accident: ['crash', 'stalled', 'traffic', 'speedtrap'], hazard: ['pothole', 'hazard', 'flood', 'roadworks', 'lights_out', 'roadblock', 'stoning', 'animals', 'riot', 'storm'], emergency: ['fire', 'outage'] };
async function hotspots(request, env, H) {
  const u = new URL(request.url), b = areaBox(u); if (!b) return H.fail('bad_area');
  const G = 0.005, sinceMs = Date.now() - 30 * 24 * HOUR, rows = [], cells = new Map(), of = {};
  for (const [g, ks] of Object.entries(HS_GROUP)) ks.forEach(k => { of[k] = g; });
  const r = (await env.DB.prepare("SELECT category, lat, lng, (SELECT COUNT(*) FROM map_votes v WHERE v.pin_id = map_pins.id AND v.vote = 1) AS cv FROM map_pins WHERE status != 'removed' AND created_at >= ?1 AND lat BETWEEN ?2 AND ?3 AND lng BETWEEN ?4 AND ?5 LIMIT 20000").bind(sinceMs, b.s, b.n, b.w, b.e).all()).results || [];
  const rad = x => x * Math.PI / 180, far = (la, ln) => { const a = Math.sin(rad(la - b.la) / 2) ** 2 + Math.cos(rad(b.la)) * Math.cos(rad(la)) * Math.sin(rad(ln - b.ln) / 2) ** 2; return 12742 * Math.asin(Math.sqrt(a)) > b.km; };
  for (const p of r) {
    const g = of[p.category]; if (!g || far(p.lat, p.lng)) continue;
    const ci = Math.floor((p.lat + 90) / G), cj = Math.floor((p.lng + 180) / G), k = ci + ':' + cj, c = cells.get(k) || { ci, cj };
    c[g] = (c[g] || 0) + 1; c['v' + g] = (c['v' + g] || 0) + (p.cv || 0); cells.set(k, c);
  }
  for (const c of cells.values()) {
    let best = null, n = 0;
    for (const g of Object.keys(HS_GROUP)) if ((c[g] || 0) >= 3 && c[g] > n) { best = g; n = c[g]; }
    if (best) rows.push({ s: +(c.ci * G - 90).toFixed(4), w: +(c.cj * G - 180).toFixed(4), g: best, n, v: c['v' + best] || 0, hi: n >= 6 });
  }
  rows.sort((x, y) => y.n - x.n);
  return H.json({ size: G, cells: rows.slice(0, 400) });
}

// Surge: many people reporting the same kind of thing close together in the last 3 hours (a veld fire, a flood, a crime wave).
// Needs 5+ reports from 3+ different people in one ~3 km cell, so one person cannot fake a surge.
const SURGE_OF = { fire: 'fire', flood: 'flood', break_in: 'crime', hijacking: 'crime', robbery: 'crime', crash: 'accident', roadblock: 'road', stoning: 'road', riot: 'road', storm: 'flood', outage: 'outage' };
async function surge(request, env, H) {
  const u = new URL(request.url), b = areaBox(u); if (!b) return H.fail('bad_area');
  const since = Date.now() - 3 * HOUR;
  const { results } = await env.DB.prepare("SELECT category, lat, lng, user_id FROM map_pins WHERE status = 'active' AND expires_at > ?1 AND created_at >= ?2 AND lat BETWEEN ?3 AND ?4 AND lng BETWEEN ?5 AND ?6 LIMIT 5000").bind(Date.now(), since, b.s, b.n, b.w, b.e).all();
  const by = {}, S = 0.02; // bucket into ~2 km cells; a surge is the busiest 3x3 block of cells (about 6 km across)
  for (const p of results) { const kind = SURGE_OF[p.category]; if (kind) (by[kind] = by[kind] || []).push(p); }
  const out = [];
  for (const [kind, all] of Object.entries(by)) {
    const cells = new Map();
    for (const p of all) { const k = Math.floor(p.lat / S) + ':' + Math.floor(p.lng / S); (cells.get(k) || cells.set(k, []).get(k)).push(p); }
    const used = new Set();
    for (let round = 0; round < 3; round++) {
      let best = null;
      for (const k of cells.keys()) {
        if (used.has(k)) continue; const [a, c] = k.split(':').map(Number); let pts = [];
        for (let da = -1; da <= 1; da++) for (let dc = -1; dc <= 1; dc++) { const kk = (a + da) + ':' + (c + dc); if (!used.has(kk) && cells.has(kk)) pts = pts.concat(cells.get(kk)); }
        if (!best || pts.length > best.pts.length) best = { k, pts };
      }
      if (!best || best.pts.length < 5) break;
      const [a, c] = best.k.split(':').map(Number); for (let da = -1; da <= 1; da++) for (let dc = -1; dc <= 1; dc++) used.add((a + da) + ':' + (c + dc));
      const pts = best.pts; if (new Set(pts.map(q => q.user_id)).size < 3) continue;
      const la = pts.reduce((x, q) => x + q.lat, 0) / pts.length, ln = pts.reduce((x, q) => x + q.lng, 0) / pts.length;
      const r = Math.max(1, ...pts.map(q => hav(la, ln, q.lat, q.lng))), d = hav(b.la, b.ln, la, ln); if (d > b.km) continue;
      out.push({ kind, n: pts.length, lat: +la.toFixed(3), lng: +ln.toFixed(3), r: +Math.min(r + 0.5, 6).toFixed(1), d: +d.toFixed(1) });
    }
  }
  out.sort((x, y) => y.n - x.n);
  return H.json({ surges: out.slice(0, 5) });
}

async function feed(request, env, H, me) {
  await ensureMedia(env); await ensureNote(env); await ensureComments(env);
  const u = new URL(request.url);
  const ids = (u.searchParams.get('ids') || '').split(',').filter(i => UUID.test(i)).slice(0, 30);
  if (ids.length) { // "Following" tab: the reports this phone follows, wherever they are
    const { results } = await env.DB.prepare(
      'SELECT p.id, p.user_id, p.category, p.lat, p.lng, p.tags, p.note, p.stage, p.stage_ts, p.created_at, p.expires_at, ' +
      '(SELECT COUNT(*) FROM map_votes v WHERE v.pin_id = p.id AND v.vote = 1) AS c, ' +
      '(SELECT COUNT(*) FROM map_votes v WHERE v.pin_id = p.id AND v.vote = 0) AS g, ' +
      '(SELECT COUNT(*) FROM map_media mm WHERE mm.pin_id = p.id) AS mc, ' +
      "(SELECT COUNT(*) FROM map_comments cm WHERE cm.pin_id = p.id AND cm.status = 'ok') AS cc, " +
    "(SELECT text FROM map_comments cm WHERE cm.pin_id = p.id AND cm.status = 'ok' ORDER BY ts DESC LIMIT 1) AS tc, " +
      '(SELECT vote FROM map_votes v WHERE v.pin_id = p.id AND v.user_id = ?) AS my_vote ' +
      "FROM map_pins p WHERE p.status = 'active' AND p.id IN (" + ids.map(() => '?').join(',') + ') ORDER BY p.created_at DESC'
    ).bind(me.id, ...ids).all();
    const posts = results.map(p => ({ ...shape(p, me), comments: p.cc || 0, tc: p.tc ? String(p.tc).slice(0, 110) : null, live: p.expires_at > Date.now() }));
    return H.json({ posts, total: posts.length, now: Date.now() });
  }
  const bx = areaBox(u); if (!bx) return H.fail('bad_area');
  const cat = u.searchParams.get('cat'), top = u.searchParams.get('sort') === 'top';
  if (cat && !TTL_H[cat]) return H.fail('invalid');
  const since = Date.now() - periodMs(u);
  const { results } = await env.DB.prepare(
    'SELECT p.id, p.user_id, p.category, p.lat, p.lng, p.tags, p.note, p.stage, p.stage_ts, p.created_at, p.expires_at, ' +
    '(SELECT COUNT(*) FROM map_votes v WHERE v.pin_id = p.id AND v.vote = 1) AS c, ' +
    '(SELECT COUNT(*) FROM map_votes v WHERE v.pin_id = p.id AND v.vote = 0) AS g, ' +
    '(SELECT COUNT(*) FROM map_media mm WHERE mm.pin_id = p.id) AS mc, ' +
    "(SELECT COUNT(*) FROM map_comments cm WHERE cm.pin_id = p.id AND cm.status = 'ok') AS cc, " +
    "(SELECT text FROM map_comments cm WHERE cm.pin_id = p.id AND cm.status = 'ok' ORDER BY ts DESC LIMIT 1) AS tc, " +
    '(SELECT vote FROM map_votes v WHERE v.pin_id = p.id AND v.user_id = ?) AS my_vote ' +
    "FROM map_pins p WHERE p.status = 'active' AND p.created_at > ? AND p.lat BETWEEN ? AND ? AND p.lng BETWEEN ? AND ? " + (cat ? 'AND p.category = ? ' : '') +
    'ORDER BY p.created_at DESC LIMIT 300'
  ).bind(...[me.id, since, bx.s, bx.n, bx.w, bx.e].concat(cat ? [cat] : [])).all();
  let posts = results.filter(p => hav(bx.la, bx.ln, p.lat, p.lng) <= bx.km).map(p => ({ ...shape(p, me), comments: p.cc || 0, tc: p.tc ? String(p.tc).slice(0, 110) : null, live: p.expires_at > Date.now() }));
  const st = u.searchParams.get('st');
  if (st === 'open') posts = posts.filter(p => p.stage !== 'resolved' && p.expires_at > Date.now());
  else if (STAGES.includes(st)) posts = posts.filter(p => p.stage === st);
  if (top) posts.sort((a, b) => (b.confirms - b.gone) - (a.confirms - a.gone) || b.created_at - a.created_at);
  else if (u.searchParams.get('sort') === 'hot') { const sc = p => (p.confirms - p.gone + 2 * p.comments + 1) / Math.pow((Date.now() - p.created_at) / HOUR + 2, 1.3); posts.sort((a, b) => sc(b) - sc(a)); }
  return H.json({ posts: posts.slice(0, 60), total: posts.length, now: Date.now() });
}

async function pinStatus(request, env, H) { // lets a phone ask what changed on the reports it follows (ids stay on the phone until asked)
  await ensureNote(env); await ensureComments(env);
  const ids = (new URL(request.url).searchParams.get('ids') || '').split(',').filter(i => UUID.test(i)).slice(0, 30);
  if (!ids.length) return H.json({ pins: [] });
  const { results } = await env.DB.prepare('SELECT p.id, p.category, p.status, p.stage, p.stage_ts, p.expires_at, ' +
    '(SELECT COUNT(*) FROM map_votes v WHERE v.pin_id = p.id AND v.vote = 1) AS c, ' +
    "(SELECT COUNT(*) FROM map_comments cm WHERE cm.pin_id = p.id AND cm.status = 'ok') AS cc FROM map_pins p WHERE p.id IN (" + ids.map(() => '?').join(',') + ')').bind(...ids).all();
  return H.json({ pins: results.map(p => ({ id: p.id, category: p.category, gone: p.status !== 'active' || p.expires_at < Date.now(), stage: STAGES.includes(p.stage) ? p.stage : (p.c >= 2 ? 'verified' : 'submitted'), comments: p.cc || 0, confirms: p.c || 0 })) }, 200, { 'cache-control': 'no-store' });
}

const AKINDS = ['weather', 'water', 'electricity', 'road', 'safety'];
let alertsOk = false;
async function ensureAlerts(env) {
  if (alertsOk) return;
  await env.DB.prepare('CREATE TABLE IF NOT EXISTS official_alerts (id TEXT PRIMARY KEY, kind TEXT NOT NULL, title TEXT NOT NULL, body TEXT, la REAL NOT NULL, ln REAL NOT NULL, km REAL NOT NULL, created_at INTEGER NOT NULL, expires_at INTEGER NOT NULL, removed INTEGER NOT NULL DEFAULT 0)').run();
  alertsOk = true;
}
async function listAlerts(request, env, H) { // official alerts whose area covers (or is near) the point the phone asks about
  await ensureAlerts(env);
  const u = new URL(request.url), la = num(u.searchParams.get('lat')), ln = num(u.searchParams.get('lng'));
  if (isNaN(la) || isNaN(ln)) return H.fail('bad_area');
  const { results } = await env.DB.prepare('SELECT id, kind, title, body, la, ln, km, created_at, expires_at FROM official_alerts WHERE removed = 0 AND expires_at > ? ORDER BY created_at DESC LIMIT 100').bind(Date.now()).all();
  const near = results.filter(a => hav(la, ln, a.la, a.ln) <= a.km + 10).slice(0, 10);
  return H.json({ alerts: near.map(a => ({ id: a.id, kind: a.kind, title: a.title, body: a.body, lat: a.la, lng: a.ln, km: a.km, created_at: a.created_at, expires_at: a.expires_at })) }, 200, { 'cache-control': 'public, max-age=60' });
}

async function stats(request, env, H) {
  const u = new URL(request.url), bx = areaBox(u); if (!bx) return H.fail('bad_area');
  const span = periodMs(u), now = Date.now(), since = now - span;
  const { results } = await env.DB.prepare(
    "SELECT p.category, p.lat, p.lng, p.created_at, (SELECT COUNT(*) FROM map_votes v WHERE v.pin_id = p.id AND v.vote = 1) AS c FROM map_pins p WHERE p.status IN ('active','hidden') AND p.created_at > ? AND p.lat BETWEEN ? AND ? AND p.lng BETWEEN ? AND ? LIMIT 5000"
  ).bind(since - span, bx.s, bx.n, bx.w, bx.e).all();
  const rows = results.filter(r => hav(bx.la, bx.ln, r.lat, r.lng) <= bx.km);
  const cur = rows.filter(r => r.created_at > since), prev = rows.length - cur.length;
  const by = {}, hours = new Array(24).fill(0), days = {};
  const SAFE = ['break_in', 'hijacking', 'robbery', 'suspicious', 'gbv_response', 'fire', 'outage'];
  let safety = 0, road = 0, confirmed = 0;
  for (const r of cur) {
    by[r.category] = (by[r.category] || 0) + 1; SAFE.includes(r.category) ? safety++ : road++; if (r.c >= 2) confirmed++;
    const t = new Date(r.created_at + 2 * HOUR); hours[t.getUTCHours()]++; const k = t.toISOString().slice(0, 10); days[k] = (days[k] || 0) + 1;
  }
  const nd = Math.round(span / (24 * HOUR)), series = [];
  for (let i = nd - 1; i >= 0; i--) { const k = new Date(now + 2 * HOUR - i * 24 * HOUR).toISOString().slice(0, 10); series.push([k, days[k] || 0]); }
  const cats = Object.entries(by).sort((a, b) => b[1] - a[1]).map(([k, n]) => ({ k, n }));
  const peak = cur.length >= 5 ? hours.indexOf(Math.max(...hours)) : null;
  return H.json({ total: cur.length, prev, safety, road, confirmed, cats, series, peak, km: bx.km, days: nd }, 200, { 'cache-control': 'public, max-age=120' });
}

async function listComments(env, H, me, pinId) {
  await ensureComments(env);
  const pin = await env.DB.prepare("SELECT user_id FROM map_pins WHERE id = ? AND status = 'active'").bind(pinId).first();
  if (!pin) return H.fail('not_found', 404);
  const { results } = await env.DB.prepare("SELECT id, user_id, text, ts FROM map_comments WHERE pin_id = ? AND status = 'ok' ORDER BY ts ASC LIMIT 60").bind(pinId).all();
  const out = [];
  for (const r of results) out.push({ id: r.id, who: await aliasFor(env, H, r.user_id, 'pin:' + pinId), op: r.user_id === pin.user_id, mine: r.user_id === me.id, text: r.text, ts: r.ts });
  return H.json({ comments: out });
}
async function addComment(request, env, H, me, pinId) {
  await ensureComments(env);
  const b = await H.readJson(request); if (!b || typeof b.text !== 'string') return H.fail('bad_request');
  const pin = await env.DB.prepare("SELECT id FROM map_pins WHERE id = ? AND status = 'active'").bind(pinId).first();
  if (!pin) return H.fail('not_found', 404);
  const text = scrub(b.text.slice(0, 400)).text.slice(0, 200).trim(); if (text.length < 2) return H.fail('too_short');
  if (await overLimit(env, 'map_comments', 'ts', me.id, 12)) return H.fail('rate_limited', 429);
  const id = crypto.randomUUID();
  await env.DB.prepare('INSERT INTO map_comments (id, pin_id, user_id, text, ts) VALUES (?, ?, ?, ?, ?)').bind(id, pinId, me.id, text, Date.now()).run();
  { const o = await env.DB.prepare('SELECT user_id, category FROM map_pins WHERE id = ?').bind(pinId).first(); if (o && o.user_id !== me.id) await notify(env, o.user_id, 'comment', pinId, 'New comment on your ' + o.category.replace(/_/g, ' ') + ' report: ' + text.slice(0, 80)); }
  return H.json({ ok: true, id });
}
async function commentAct(env, H, me, id, act) {
  await ensureComments(env);
  const c = await env.DB.prepare("SELECT id, user_id FROM map_comments WHERE id = ? AND status = 'ok'").bind(id).first();
  if (!c) return H.fail('not_found', 404);
  if (act === 'delete') { if (c.user_id !== me.id) return H.fail('forbidden', 403); await env.DB.prepare("UPDATE map_comments SET status = 'removed' WHERE id = ?").bind(id).run(); return H.json({ ok: true }); }
  if (await overLimit(env, 'map_flags', 'ts', me.id, LIMITS.flags)) return H.fail('rate_limited', 429);
  await env.DB.prepare('INSERT OR IGNORE INTO map_flags (pin_id, user_id, ts) VALUES (?, ?, ?)').bind(id, me.id, Date.now()).run();
  const f = await env.DB.prepare('SELECT COUNT(*) AS n FROM map_flags WHERE pin_id = ?').bind(id).first();
  if (f.n >= 2) await env.DB.prepare("UPDATE map_comments SET status = 'flagged' WHERE id = ?").bind(id).run();
  return H.json({ ok: true });
}

// Area summaries are the same for everyone nearby, so compute once a minute per ~1 km cell and serve the rest from the edge cache.
async function cachedGet(request, wu, run) {
  const u = new URL(request.url);
  for (const k of ['lat', 'lng']) { const v = num(u.searchParams.get(k)); if (!isNaN(v)) u.searchParams.set(k, v.toFixed(2)); }
  const req = new Request(u.toString(), { method: 'GET' }), c = typeof caches !== 'undefined' ? caches.default : null;
  try { if (c) { const hit = await c.match(req); if (hit) return hit; } } catch (_) {}
  const res = await run(req); if (!res.ok) return res;
  const out = new Response(res.body, res); out.headers.set('cache-control', 'public, max-age=60');
  try { if (c && wu) wu(c.put(req, out.clone())); } catch (_) {}
  return out;
}

// Road under a report: server-side lookup so phones never contact a third party. Only the rounded
// incident coordinate (no user identity) goes to Overpass; results are edge-cached for a week.
async function roadseg(request, wu) {
  const u = new URL(request.url), lat = num(u.searchParams.get('lat')), lng = num(u.searchParams.get('lng'));
  if (isNaN(lat) || isNaN(lng) || Math.abs(lat) > 90 || Math.abs(lng) > 180) return new Response('{"line":null}', { status: 400, headers: { 'content-type': 'application/json' } });
  const la = +lat.toFixed(4), ln = +lng.toFixed(4), key = new Request('https://siza.cache/roadseg/' + la + '/' + ln), c = typeof caches !== 'undefined' ? caches.default : null;
  try { if (c) { const hit = await c.match(key); if (hit) return hit; } } catch (_) {}
  let line = null;
  try {
    const q = '[out:json][timeout:8];way(around:45,' + la + ',' + ln + ')["highway"~"^(motorway|trunk|primary|secondary|tertiary|unclassified|residential|service|living_street|motorway_link|trunk_link|primary_link|secondary_link|tertiary_link)$"];out geom;';
    const r = await fetch('https://overpass-api.de/api/interpreter', { method: 'POST', body: 'data=' + encodeURIComponent(q), headers: { 'content-type': 'application/x-www-form-urlencoded', 'user-agent': 'SpottaApp/1.0 (road lookup)' } });
    if (r.ok) {
      const d = await r.json(), k = Math.cos(la * Math.PI / 180); let best = null;
      for (const w of d.elements || []) { const g = w.geometry || []; for (let i = 0; i < g.length; i++) { const dy = (g[i].lat - la) * 111320, dx = (g[i].lon - ln) * 111320 * k, dd = dx * dx + dy * dy; if (!best || dd < best.dd) best = { dd, g, i }; } }
      if (best) {
        const g = best.g, step = (a, b) => Math.hypot((g[a].lat - g[b].lat) * 111320, (g[a].lon - g[b].lon) * 111320 * k);
        let a = best.i, b = best.i, len = 0; while (a > 0 && len < 150) { len += step(a, a - 1); a--; } len = 0; while (b < g.length - 1 && len < 150) { len += step(b, b + 1); b++; }
        line = g.slice(a, b + 1).map(x => [+x.lat.toFixed(5), +x.lon.toFixed(5)]);
        if (line.length < 2) line = null;
      }
    }
  } catch (_) {}
  const out = new Response(JSON.stringify({ line }), { headers: { 'content-type': 'application/json', 'cache-control': 'public, max-age=' + (line ? 604800 : 600) } });
  try { if (c && wu) wu(c.put(key, out.clone())); } catch (_) {}
  return out;
}

// SAWS severe-weather warnings (CAP). One shared, edge-cached digest of the newest warnings; each request only does a point-in-polygon test.
const WXLV = { Minor: 1, Moderate: 2, Severe: 3, Extreme: 4 };
function pip(lat, lng, poly) { let c = false; for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) { const a = poly[i], b = poly[j]; if ((a[0] > lat) !== (b[0] > lat) && lng < (b[1] - a[1]) * (lat - a[0]) / (b[0] - a[0]) + a[1]) c = !c; } return c; }
export function parseCap(xml) {
  const tag = (t, x) => { const m = x.match(new RegExp('<' + t + '>([\\s\\S]*?)</' + t + '>')); return m ? m[1].trim() : ''; };
  const out = [];
  for (const m of xml.matchAll(/<info>([\s\S]*?)<\/info>/g)) {
    const inf = m[1], expires = Date.parse(tag('expires', inf)), onset = Date.parse(tag('onset', inf)) || 0;
    if (isNaN(expires)) continue;
    const polys = []; let areas = [];
    for (const a of inf.matchAll(/<area>([\s\S]*?)<\/area>/g)) {
      areas.push(tag('areaDesc', a[1]));
      for (const pg of a[1].matchAll(/<polygon>([\s\S]*?)<\/polygon>/g)) { const pts = pg[1].trim().split(/\s+/).map(q => q.split(',').map(Number)).filter(q => q.length === 2 && !isNaN(q[0]) && !isNaN(q[1])); if (pts.length > 2) polys.push(pts); }
    }
    const lvl = (tag('parameter', inf).match(/Level\s*(\d)/i) || [])[1];
    out.push({ event: tag('event', inf), sev: tag('severity', inf), level: lvl ? +lvl : (WXLV[tag('severity', inf)] || 1), onset, expires, text: tag('description', inf).replace(/\s+/g, ' ').slice(0, 220), area: areas.slice(0, 3).join(', '), polys });
  }
  return out;
}
async function wxDigest(wu) {
  const key = new Request('https://siza.cache/saws-digest'), c = typeof caches !== 'undefined' ? caches.default : null;
  try { if (c) { const hit = await c.match(key); if (hit) return await hit.json(); } } catch (_) {}
  let all = [];
  try {
    const feed = await (await fetch('http://caps.weathersa.co.za/Home/RssFeed', { headers: { 'user-agent': 'SpottaApp/1.0' } })).text();
    const seen = new Set(), links = [];
    for (const m of feed.matchAll(/<item>([\s\S]*?)<\/item>/g)) { const l = (m[1].match(/<link>\s*([^<\s]+)\s*<\/link>/) || [])[1], d = Date.parse((m[1].match(/<pubDate>([^<]+)<\/pubDate>/) || [])[1]); if (!l || seen.has(l) || !(Date.now() - d < 48 * 3600e3)) continue; seen.add(l); links.push(l); if (links.length >= 24) break; }
    const xs = await Promise.all(links.map(l => fetch(l.replace(/^http:/, 'https:')).then(r => r.ok ? r.text() : fetch(l).then(q => q.text())).catch(() => '')));
    const keep = new Map();
    for (const x of xs) { if (!x || /<status>\s*(Test|Exercise)/i.test(x) || /<msgType>\s*Cancel/i.test(x)) continue; for (const w of parseCap(x)) { if (w.expires < Date.now()) continue; keep.set(w.event + '|' + w.area + '|' + w.onset, w); } }
    all = [...keep.values()];
  } catch (_) {}
  const res = new Response(JSON.stringify(all), { headers: { 'content-type': 'application/json', 'cache-control': 'public, max-age=' + (all.length ? 900 : 300) } });
  try { if (c && wu) wu(c.put(key, res.clone())); } catch (_) {}
  return all;
}
async function weatherWarn(request, wu) {
  const u = new URL(request.url), lat = num(u.searchParams.get('lat')), lng = num(u.searchParams.get('lng'));
  if (isNaN(lat) || isNaN(lng) || lat > -21 || lat < -36 || lng < 14 || lng > 34) return new Response('{"warnings":[]}', { headers: { 'content-type': 'application/json' } });
  const now = Date.now(), hit = (await wxDigest(wu)).filter(w => w.expires > now && w.polys.some(p => pip(lat, lng, p)))
    .map(w => ({ event: w.event, level: w.level, sev: w.sev, onset: w.onset, expires: w.expires, area: w.area, text: w.text })).sort((a, b) => b.level - a.level).slice(0, 4);
  return new Response(JSON.stringify({ warnings: hit }), { headers: { 'content-type': 'application/json', 'cache-control': 'public, max-age=300' } });
}

// Live traffic tiles (TomTom flow). Proxied so the key stays on the server and phones never talk to a third party. Off until TOMTOM_KEY is set.
async function trafficTile(request, env, wu, z, x, y) {
  if (!env.TOMTOM_KEY) return new Response('', { status: 404 });
  z = +z; x = +x; y = +y; if (!(z >= 8 && z <= 18) || x < 0 || y < 0 || x >= 2 ** z || y >= 2 ** z) return new Response('', { status: 400 });
  const key = new Request('https://siza.cache/traffic/' + z + '/' + x + '/' + y), c = typeof caches !== 'undefined' ? caches.default : null;
  try { if (c) { const hit = await c.match(key); if (hit) return hit; } } catch (_) {}
  const r = await fetch('https://api.tomtom.com/traffic/map/4/tile/flow/relative0/' + z + '/' + x + '/' + y + '.png?key=' + encodeURIComponent(env.TOMTOM_KEY) + '&tileSize=256');
  if (!r.ok) return new Response('', { status: 502 });
  const out = new Response(r.body, { headers: { 'content-type': 'image/png', 'cache-control': 'public, max-age=60' } });
  try { if (c && wu) wu(c.put(key, out.clone())); } catch (_) {}
  return out;
}

// Live jams near a point (TomTom incidents, jams only). Cached per ~5 km cell for 2 minutes so many phones share one upstream call. Off until TOMTOM_KEY is set.
async function trafficJams(request, env, wu) {
  if (!env.TOMTOM_KEY) return new Response(JSON.stringify({ on: false, jams: [] }), { headers: { 'content-type': 'application/json' } });
  const u = new URL(request.url), lat = +u.searchParams.get('lat'), lng = +u.searchParams.get('lng');
  if (!(lat > -36 && lat < -21 && lng > 15 && lng < 34)) return new Response('{"on":true,"jams":[]}', { status: 400, headers: { 'content-type': 'application/json' } });
  const la = Math.round(lat * 20) / 20, ln = Math.round(lng * 20) / 20;
  const key = new Request('https://siza.cache/jams/' + la + '/' + ln), c = typeof caches !== 'undefined' ? caches.default : null;
  try { if (c) { const hit = await c.match(key); if (hit) return hit; } } catch (_) {}
  const d = 0.2, bbox = [ln - d, la - d, ln + d, la + d].map(v => v.toFixed(4)).join(',');
  const q = 'https://api.tomtom.com/traffic/services/5/incidentDetails?key=' + encodeURIComponent(env.TOMTOM_KEY) + '&bbox=' + bbox
    + '&fields=' + encodeURIComponent('{incidents{type,geometry{type,coordinates},properties{id,iconCategory,magnitudeOfDelay,delay,length,from,to,roadNumbers}}}')
    + '&language=en-GB&categoryFilter=6&timeValidityFilter=present';
  let r; try { r = await fetch(q); } catch (_) { return new Response('{"on":true,"jams":[]}', { status: 502, headers: { 'content-type': 'application/json' } }); }
  if (!r.ok) return new Response('{"on":true,"jams":[]}', { status: 502, headers: { 'content-type': 'application/json' } });
  const j = await r.json().catch(() => ({})), jams = [];
  for (const it of (j.incidents || []).slice(0, 60)) {
    const p = it.properties || {}, g = it.geometry || {}; let co = g.type === 'Point' ? [g.coordinates] : g.coordinates || [];
    if (co.length > 40) { const s = Math.ceil(co.length / 40); co = co.filter((_, i) => i % s === 0 || i === co.length - 1); }
    if (!co.length || (p.magnitudeOfDelay || 0) < 2) continue;
    jams.push({ id: String(p.id || '').slice(0, 40), road: (p.roadNumbers && p.roadNumbers[0]) || p.from || '', from: p.from || '', to: p.to || '', mag: p.magnitudeOfDelay || 0, delay: Math.round((p.delay || 0) / 60), len: p.length || 0, pts: co.map(x => [+x[1].toFixed(5), +x[0].toFixed(5)]) });
  }
  const out = new Response(JSON.stringify({ on: true, jams }), { headers: { 'content-type': 'application/json', 'cache-control': 'public, max-age=120' } });
  try { if (c && wu) wu(c.put(key, out.clone())); } catch (_) {}
  return out;
}

// Real driving routes (TomTom with traffic when a key is set, otherwise the public OSRM router). Only rounded start and end points are sent upstream; nothing is stored.
async function routeCheck(request, env, wu) {
  const u = new URL(request.url), P = n => +(+u.searchParams.get(n)).toFixed(3), a = [P('la'), P('ln')], b = [P('la2'), P('ln2')];
  const ok = v => v[0] > -36 && v[0] < -21 && v[1] > 15 && v[1] < 34, J = (o, s) => new Response(JSON.stringify(o), { status: s || 200, headers: { 'content-type': 'application/json', 'cache-control': 'public, max-age=300' } });
  if (!ok(a) || !ok(b)) return J({ routes: [] }, 400);
  const key = new Request('https://siza.cache/route/' + a + '/' + b), c = typeof caches !== 'undefined' ? caches.default : null;
  try { if (c) { const hit = await c.match(key); if (hit) return hit; } } catch (_) {}
  const thin = pts => { const s = Math.max(1, Math.ceil(pts.length / 160)); return pts.filter((_, i) => i % s === 0 || i === pts.length - 1).map(x => [+x[0].toFixed(5), +x[1].toFixed(5)]); };
  let routes = [];
  try {
    if (env.TOMTOM_KEY) {
      const r = await fetch('https://api.tomtom.com/routing/1/calculateRoute/' + a + ':' + b + '/json?key=' + encodeURIComponent(env.TOMTOM_KEY) + '&maxAlternatives=2&traffic=true&travelMode=car');
      if (r.ok) routes = ((await r.json()).routes || []).map(x => ({ min: Math.round(x.summary.travelTimeInSeconds / 60), km: +(x.summary.lengthInMeters / 1000).toFixed(1), delay: Math.round((x.summary.trafficDelayInSeconds || 0) / 60), pts: thin([].concat(...x.legs.map(l => l.points.map(p => [p.latitude, p.longitude])))) }));
    }
    if (!routes.length) {
      const r = await fetch('https://router.project-osrm.org/route/v1/driving/' + a[1] + ',' + a[0] + ';' + b[1] + ',' + b[0] + '?overview=full&geometries=geojson&alternatives=true');
      if (r.ok) routes = ((await r.json()).routes || []).slice(0, 3).map(x => ({ min: Math.round(x.duration / 60), km: +(x.distance / 1000).toFixed(1), delay: 0, pts: thin(x.geometry.coordinates.map(p => [p[1], p[0]])) }));
    }
  } catch (_) {}
  const out = J({ routes });
  try { if (c && wu && routes.length) wu(c.put(key, out.clone())); } catch (_) {}
  return out;
}

export async function handleMap(request, env, path, H, wu) {
  const m = request.method;
  if (path === '/ctl' && m === 'GET') return new Response(JSON.stringify(publicCtl(await getCtl(env))), { headers: { 'content-type': 'application/json', 'cache-control': 'public, max-age=30' } });
  { const bl = await blocked(request, env, path, m); if (bl) return H.fail(bl, 423); }
  if (path === '/join' && m === 'POST') return join(request, env, H);
  const me = await authUser(request, env, H);
  // Reading the map needs no account: guests see the same coarse pins, just without "mine" or their votes.
  if (path === '/area-reports' && m === 'GET' && (!me || !me.banned)) return areaReports(request, env, H, me || { id: '', banned: 0 });
  if (path === '/pins' && m === 'GET' && (!me || !me.banned)) return listPins(request, env, H, me || { id: '', banned: 0 });
  const guest = me || { id: '', banned: 0 }; let g;
  if (path === '/alerts' && m === 'GET') return listAlerts(request, env, H);
  if (path === '/hotspots' && m === 'GET') return cachedGet(request, wu, r => hotspots(r, env, H));
  { const tm = path.match(/^\/traffic\/(\d+)\/(\d+)\/(\d+)\.png$/); if (tm && m === 'GET') return trafficTile(request, env, wu, tm[1], tm[2], tm[3]); }
  if (path === '/route' && m === 'GET') return routeCheck(request, env, wu);
  if (path === '/traffic/jams' && m === 'GET') return trafficJams(request, env, wu);
  if (path === '/traffic/status' && m === 'GET') return new Response(JSON.stringify({ on: !!env.TOMTOM_KEY }), { headers: { 'content-type': 'application/json', 'cache-control': 'public, max-age=300' } });
  if (path === '/weather-warnings' && m === 'GET') return weatherWarn(request, wu);
  if (path === '/roadseg' && m === 'GET') return roadseg(request, wu);
  if (path === '/surge' && m === 'GET') return cachedGet(request, wu, r => surge(r, env, H));
  if (path === '/pins/status' && m === 'GET') return pinStatus(request, env, H);
  if (path === '/feed' && m === 'GET' && !guest.banned) return feed(request, env, H, guest);
  if (path === '/stats' && m === 'GET') return stats(request, env, H);
  if (path === '/push/key' && m === 'GET') return pushRoutes(request, env, path, H);
  if ((g = path.match(/^\/pins\/([0-9a-f-]{36})\/comments$/)) && m === 'GET' && !guest.banned) return listComments(env, H, guest, g[1]);
  if (!me) return H.fail('unauthorised', 401);
  if (me.banned) return H.fail('banned', 403);
  let x;
  if (path.startsWith('/push/')) return (await pushRoutes(request, env, path, H)) || H.fail('not_found', 404);
  { const cr = await credRoutes(request, env, H, me, path, m); if (cr) return cr; }
  { const ch = await chatRoutes(request, env, H, me, path, m); if (ch) return ch; }
  { const sp = await sponsorRoutes(request, env, H, path, m); if (sp) return sp; }
  if (path === '/pins' && m === 'GET') return listPins(request, env, H, me);
  if (path === '/pins' && m === 'POST') return createPin(request, env, H, me, wu);
  if ((x = path.match(/^\/pins\/([0-9a-f-]{36})\/move$/)) && m === 'POST') return movePin(request, env, H, me, x[1]);
  if ((x = path.match(/^\/pins\/([0-9a-f-]{36})$/))) { if (m === 'PATCH') return editPin(request, env, H, me, x[1]); if (m === 'DELETE') return undoPin(env, H, me, x[1]); }
  if ((x = path.match(/^\/pins\/([0-9a-f-]{36})\/media$/))) { if (m === 'POST') return addMedia(request, env, H, me, x[1]); if (m === 'GET') return listMedia(env, H, x[1]); }
  if ((x = path.match(/^\/media\/([0-9a-f-]{36})$/)) && m === 'GET') return getMedia(env, H, x[1]);
  if ((x = path.match(/^\/pins\/([0-9a-f-]{36})\/vote$/)) && m === 'POST') return votePin(request, env, H, me, x[1]);
  if ((x = path.match(/^\/pins\/([0-9a-f-]{36})\/comments$/)) && m === 'POST') return addComment(request, env, H, me, x[1]);
  if ((x = path.match(/^\/comments\/([0-9a-f-]{36})$/)) && m === 'DELETE') return commentAct(env, H, me, x[1], 'delete');
  if ((x = path.match(/^\/comments\/([0-9a-f-]{36})\/flag$/)) && m === 'POST') return commentAct(env, H, me, x[1], 'flag');
  if ((x = path.match(/^\/pins\/([0-9a-f-]{36})\/flag$/)) && m === 'POST') return flagPin(env, H, me, x[1]);
  return H.fail('not_found', 404);
}

/* ---------- moderation (called only after a screener session is verified) ---------- */
export async function handleMapAdmin(request, env, sub, method, H) {
  let x;
  { const ca = await chatAdmin(env, sub, method, H); if (ca) return ca; }
  { const sa = await sponsorAdmin(request, env, sub, method, H); if (sa) return sa; }
  { const pa = await partnerAdmin(request, env, sub, method, H); if (pa) return pa; }
  if (sub === '/comments' && method === 'GET') {
    await ensureComments(env);
    const { results } = await env.DB.prepare("SELECT c.id, c.pin_id, c.user_id, c.text, c.ts, c.status, (SELECT COUNT(*) FROM map_flags f WHERE f.pin_id = c.id) AS flags FROM map_comments c WHERE c.status = 'flagged' OR (c.status = 'ok' AND EXISTS (SELECT 1 FROM map_flags f WHERE f.pin_id = c.id)) ORDER BY c.ts DESC LIMIT 100").all();
    return H.json({ comments: results });
  }
  if ((x = sub.match(/^\/comments\/([0-9a-f-]{36})$/)) && method === 'POST') {
    const b = await H.readJson(request); if (!b || !['ok', 'removed'].includes(b.status)) return H.fail('invalid');
    await ensureComments(env); if (b.status === 'ok') await env.DB.prepare('DELETE FROM map_flags WHERE pin_id = ?').bind(x[1]).run();
    await env.DB.prepare('UPDATE map_comments SET status = ? WHERE id = ?').bind(b.status, x[1]).run();
    return H.json({ ok: true });
  }
  if (sub === '/alerts' && method === 'GET') {
    await ensureAlerts(env);
    const { results } = await env.DB.prepare('SELECT * FROM official_alerts WHERE removed = 0 AND expires_at > ? ORDER BY created_at DESC LIMIT 50').bind(Date.now()).all();
    return H.json({ alerts: results });
  }
  if (sub === '/alerts' && method === 'POST') {
    const b = await H.readJson(request); await ensureAlerts(env);
    const la = num(b && b.lat), ln = num(b && b.lng), km = num(b && b.km), hrs = num(b && b.hours);
    const title = scrub(String((b && b.title) || '').slice(0, 100)).text.slice(0, 80).trim();
    if (!b || !AKINDS.includes(b.kind) || !title || [la, ln, km, hrs].some(isNaN) || la < LAT0 || la > LAT1 || ln < LNG0 || ln > LNG1 || km < 1 || km > 300 || hrs < 1 || hrs > 720) return H.fail('invalid');
    const a = { id: crypto.randomUUID(), kind: b.kind, title, body: scrub(String(b.body || '').slice(0, 400)).text.slice(0, 300) || null, lat: la, lng: ln, km, now: Date.now() };
    await env.DB.prepare('INSERT INTO official_alerts (id, kind, title, body, la, ln, km, created_at, expires_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)').bind(a.id, a.kind, a.title, a.body, la, ln, km, a.now, a.now + hrs * HOUR).run();
    let sent = 0; if (b.push) { try { sent = await notifyArea(env, a); } catch (_) {} }
    return H.json({ ok: true, id: a.id, pushed: sent });
  }
  if ((x = sub.match(/^\/alerts\/([0-9a-f-]{36})$/)) && method === 'DELETE') {
    await ensureAlerts(env); await env.DB.prepare('UPDATE official_alerts SET removed = 1 WHERE id = ?').bind(x[1]).run(); return H.json({ ok: true });
  }
  if (sub === '/pins' && method === 'GET') {
    await ensureNote(env);
    const st = new URL(request.url).searchParams.get('status') || 'flagged';
    if (!['active', 'hidden', 'flagged', 'removed'].includes(st)) return H.fail('invalid');
    const { results } = await env.DB.prepare(
      'SELECT p.id, p.category, p.lat, p.lng, p.tags, p.stage, p.created_at, p.status, p.user_id, u.pseudonym, u.banned, ' +
      '(SELECT COUNT(*) FROM map_flags f WHERE f.pin_id = p.id) AS flags, ' +
      '(SELECT COUNT(*) FROM map_votes v WHERE v.pin_id = p.id AND v.vote = 1) AS confirms, ' +
      '(SELECT COUNT(*) FROM map_votes v WHERE v.pin_id = p.id AND v.vote = 0) AS gone ' +
      'FROM map_pins p JOIN map_users u ON u.id = p.user_id WHERE p.status = ? ORDER BY p.created_at DESC LIMIT 100'
    ).bind(st).all();
    return H.json({ pins: results.map(r => ({ ...r, tags: JSON.parse(r.tags || '[]'), banned: !!r.banned })) });
  }
  if ((x = sub.match(/^\/pins\/([0-9a-f-]{36})$/)) && method === 'POST') {
    const b = await H.readJson(request);
    if (b && 'stage' in b) { // moderator moves a report along its lifecycle; null returns it to automatic
      await ensureNote(env);
      if (b.stage !== null && !['acknowledged', 'in_progress', 'resolved'].includes(b.stage)) return H.fail('invalid');
      await env.DB.prepare('UPDATE map_pins SET stage = ?, stage_ts = ? WHERE id = ?').bind(b.stage, b.stage ? Date.now() : null, x[1]).run();
      if (b.stage) { const o = await env.DB.prepare('SELECT user_id, category FROM map_pins WHERE id = ?').bind(x[1]).first(); if (o) await notify(env, o.user_id, 'stage', x[1], 'Your ' + o.category.replace(/_/g, ' ') + ' report is now ' + ({ acknowledged: 'acknowledged', in_progress: 'being worked on', resolved: 'resolved' })[b.stage] + '.'); }
      return H.json({ ok: true });
    }
    if (!b || !['active', 'removed'].includes(b.status)) return H.fail('invalid');
    if (b.status === 'active') await env.DB.prepare('DELETE FROM map_flags WHERE pin_id = ?').bind(x[1]).run();
    await env.DB.prepare('UPDATE map_pins SET status = ? WHERE id = ?').bind(b.status, x[1]).run();
    return H.json({ ok: true });
  }
  if ((x = sub.match(/^\/users\/([0-9a-f-]{36})\/ban$/)) && method === 'POST') {
    await env.DB.prepare('UPDATE map_users SET banned = 1 WHERE id = ?').bind(x[1]).run();
    await env.DB.prepare("UPDATE map_pins SET status = 'removed' WHERE user_id = ? AND status IN ('active','flagged','hidden')").bind(x[1]).run();
    try { await env.DB.prepare("UPDATE map_comments SET status = 'removed' WHERE user_id = ?").bind(x[1]).run(); } catch (_) {}
    return H.json({ ok: true });
  }
  return H.fail('not_found', 404);
}
