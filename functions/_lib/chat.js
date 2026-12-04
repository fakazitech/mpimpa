// Siza chat (build 026). Area rooms from a real place list, verified neighbourhood watches, polling, no direct messages, no images.
// Anonymity rules are enforced here, on the server, so a modified app cannot get around them:
//  1. Nobody types a name. Everyone appears as a server-made alias.
//  2. The alias is different in every room, so two rooms cannot be linked by name.
//  3. Phone numbers, emails, ID numbers, links, street addresses and "my name is ..." are removed before saving.
//  4. Other members never receive a user id, token, account pseudonym or exact location.

const HOUR = 3600 * 1000;
const A = ['Swift', 'Brave', 'Calm', 'Bright', 'Quiet', 'Kind', 'Steady', 'Sharp', 'Gentle', 'Bold', 'Wise', 'Keen', 'Warm', 'Clever', 'Proud', 'Honest'];
const B = ['Impala', 'Kudu', 'Eagle', 'Baobab', 'Springbok', 'Heron', 'Gecko', 'Protea', 'Ibis', 'Mongoose', 'Sable', 'Oryx', 'Fynbos', 'Lark', 'Wildebeest', 'Aloe'];
const TOPICS = [['topic-safety', 'Safety talk'], ['topic-roads', 'Roads and traffic'], ['topic-utilities', 'Power, water and outages'], ['topic-help', 'Neighbours helping neighbours']];
const CELL = 0.05;              // hood rooms: ~5 km square, never a street
const MAX_AREAS = 3, MAX_WATCHES_PER_ADMIN = 2, MAX_WATCHES_PER_AREA = 3, WATCH_MAX_MEMBERS = 300, JOIN_KM = 20, MAX_PENDING = 5;
const MAX_LEN = 500, PER_MIN = 10, PER_HOUR = 120, HIDE_AT = 3, KEEP_DAYS = 90;

// ---- rule 3: remove personal details from free text ----
const CAP = "[A-ZÀ-Ý][a-zà-ÿ'’-]{1,}";
const ci = w => w.replace(/[a-z]/g, c => '[' + c + c.toUpperCase() + ']');
const NAME = CAP + '(?:\\s+(?:(?:van|der|de|den|du|le|la|von|ter)\\s+){0,2}' + CAP + '){0,2}';
const RULES = [
  [/[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g, '[email removed]'],
  [/\b(?:https?:\/\/|www\.)\S+|\b[a-z0-9-]+\.(?:com|co\.za|org|net|me|io|app)\b\S*/gi, '[link removed]'],
  [/(?:\+?27|\b0)[\s.\-()]*\d(?:[\s.\-()]*\d){8}\b/g, '[number removed]'],
  [/\b\d(?:[\s.\-]?\d){8,}\b/g, '[number removed]'],
  [/(?:^|\s)@[\w.]{2,}/g, ' [handle removed]'],
  [new RegExp('\\b\\d{1,5}\\s*[A-Za-z]?\\s+(?:' + CAP + '\\s+){0,3}(?:street|st|road|rd|avenue|ave|drive|dr|lane|ln|crescent|cres|close|way|straat|laan|weg)\\b', 'gi'), '[address removed]'],
  [/\b(?:erf|unit|flat|apt|apartment|house|plot|stand)\s*(?:no\.?|number|nr\.?)?\s*#?\s*\d+[A-Za-z]?\b/gi, '[address removed]'],
  // "my name is Thabo Mokoena", "I'm Sipho", "call me Jan", "ek is Pieter van Wyk", "igama lami ngu Zodwa"
  [new RegExp('\\b(' + ci('my name is|my name\'s|i am called|call me|ek heet|my naam is|igama lami ngu|igama lami yi|ligama laka ke') + ')\\s+(?=' + CAP + ')' + NAME, 'g'), '$1 [name removed]'],
  [new RegExp('\\b(' + ci('i am|i\'m|im|this is|ek is') + ')\\s+(' + NAME + ')(?=[\\s,.!?]|$)', 'g'), (m, a, n) => /^(?:The|Not|So|At|In|On|Very|Just|Also|Here|There|Home|Sorry|Safe|Fine|Okay|Ok|Good|Back|Out|Still|Now|Fine|Free|Late|Near|Stuck|Lost)\b/.test(n) ? m : a + ' [name removed]']
];
export function scrub(text) {
  let t = String(text || '').normalize('NFKC').replace(/[\u0000-\u0008\u000b-\u001f\u007f​-‏‪-‮]/g, '').replace(/[ \t]+/g, ' ').trim();
  let changed = false;
  for (const [re, to] of RULES) { const n = t.replace(re, to); if (n !== t) { changed = true; t = n; } }
  return { text: t.replace(/\n{3,}/g, '\n\n'), changed };
}

// ---- rules 1 and 2: alias per user per room ----
export async function aliasFor(env, H, userId, roomId) {
  const h = H.hex(await H.hmac(env.CODE_PEPPER, 'alias:' + userId + ':' + roomId));
  const a = parseInt(h.slice(0, 2), 16), b = parseInt(h.slice(2, 4), 16), n = parseInt(h.slice(4, 6), 16);
  return A[a % A.length] + ' ' + B[b % B.length] + ' ' + (10 + (n % 90));
}


const km = (a, b, c, d) => { const R = 6371, r = Math.PI / 180, x = (c - a) * r, y = (d - b) * r, h = Math.sin(x / 2) ** 2 + Math.cos(a * r) * Math.cos(c * r) * Math.sin(y / 2) ** 2; return 2 * R * Math.asin(Math.sqrt(h)); };
const inSA = (la, ln) => isFinite(la) && isFinite(ln) && la >= -35.5 && la <= -21 && ln >= 16 && ln <= 33.5;
const cleanName = t => scrub(String(t || '')).text.replace(/\[[^\]]*\]/g, '').replace(/[^\p{L}\p{N} ,'’.()\/-]/gu, '').replace(/\s+/g, ' ').trim().slice(0, 50);

let ok = false;
async function ensureChat(env) {
  if (ok) return;
  const q = x => env.DB.prepare(x);
  await env.DB.batch([
    q("CREATE TABLE IF NOT EXISTS chat_rooms (id TEXT PRIMARY KEY, kind TEXT NOT NULL, name TEXT NOT NULL, ci INTEGER, cj INTEGER, created_at INTEGER NOT NULL, status TEXT NOT NULL DEFAULT 'open')"),
    q('CREATE TABLE IF NOT EXISTS chat_members (room_id TEXT NOT NULL, user_id TEXT NOT NULL, joined_at INTEGER NOT NULL, last_read INTEGER NOT NULL DEFAULT 0, PRIMARY KEY (room_id, user_id))'),
    q('CREATE INDEX IF NOT EXISTS cm_user ON chat_members(user_id)'),
    q("CREATE TABLE IF NOT EXISTS chat_messages (id INTEGER PRIMARY KEY AUTOINCREMENT, room_id TEXT NOT NULL, user_id TEXT NOT NULL, body TEXT NOT NULL, reply_to INTEGER, ts INTEGER NOT NULL, status TEXT NOT NULL DEFAULT 'ok')"),
    q('CREATE INDEX IF NOT EXISTS cmsg_room ON chat_messages(room_id, id)'),
    q('CREATE INDEX IF NOT EXISTS cmsg_user ON chat_messages(user_id, ts)'),
    q('CREATE TABLE IF NOT EXISTS chat_reports (msg_id INTEGER NOT NULL, reporter TEXT NOT NULL, ts INTEGER NOT NULL, PRIMARY KEY (msg_id, reporter))'),
    q('CREATE TABLE IF NOT EXISTS chat_blocks (user_id TEXT NOT NULL, blocked_id TEXT NOT NULL, ts INTEGER NOT NULL, PRIMARY KEY (user_id, blocked_id))'),
    q("CREATE TABLE IF NOT EXISTS chat_requests (id INTEGER PRIMARY KEY AUTOINCREMENT, room_id TEXT NOT NULL, user_id TEXT NOT NULL, ts INTEGER NOT NULL, status TEXT NOT NULL DEFAULT 'pending', UNIQUE (room_id, user_id))"),
    q('CREATE TABLE IF NOT EXISTS chat_bans (room_id TEXT NOT NULL, user_id TEXT NOT NULL, ts INTEGER NOT NULL, PRIMARY KEY (room_id, user_id))'),
    q("CREATE TABLE IF NOT EXISTS watch_apps (id INTEGER PRIMARY KEY AUTOINCREMENT, user_id TEXT NOT NULL, area_id TEXT NOT NULL, org TEXT NOT NULL, note TEXT NOT NULL DEFAULT '', ts INTEGER NOT NULL, status TEXT NOT NULL DEFAULT 'pending', room_id TEXT)"),
    ...TOPICS.map(([id, name]) => q("INSERT OR IGNORE INTO chat_rooms (id, kind, name, created_at) VALUES (?, 'topic', ?, ?)").bind(id, name, 0))
  ]);
  for (const a of ['ALTER TABLE chat_rooms ADD COLUMN lat REAL', 'ALTER TABLE chat_rooms ADD COLUMN lng REAL', 'ALTER TABLE chat_rooms ADD COLUMN parent TEXT',
    "ALTER TABLE chat_rooms ADD COLUMN join_mode TEXT NOT NULL DEFAULT 'open'", 'ALTER TABLE chat_rooms ADD COLUMN max_members INTEGER NOT NULL DEFAULT 0',
    "ALTER TABLE chat_members ADD COLUMN role TEXT NOT NULL DEFAULT 'member'", 'ALTER TABLE chat_messages ADD COLUMN official INTEGER NOT NULL DEFAULT 0']) {
    try { await env.DB.prepare(a).run(); } catch (_) { /* column already there */ }
  }
  ok = true;
}
const isMember = (env, room, uid) => env.DB.prepare('SELECT role FROM chat_members WHERE room_id = ? AND user_id = ?').bind(room, uid).first();
const getRoom = (env, id) => env.DB.prepare("SELECT id, kind, name, lat, lng, parent, join_mode, max_members FROM chat_rooms WHERE id = ? AND status = 'open'").bind(id).first();
const areaCount = async (env, uid) => (await env.DB.prepare("SELECT COUNT(*) AS n FROM chat_members m JOIN chat_rooms r ON r.id = m.room_id WHERE m.user_id = ? AND r.kind IN ('area','hood','watch')").bind(uid).first()).n;
const youngAccount = async (env, uid) => { const need = Number(env.WATCH_MIN_DAYS == null ? 1 : env.WATCH_MIN_DAYS); if (!need) return false; const u = await env.DB.prepare('SELECT created_day FROM map_users WHERE id = ?').bind(uid).first(); return !u || (Date.now() - Date.parse(u.created_day + 'T00:00:00Z')) < need * 86400000; };

// ---- real place list (OpenStreetMap place names, so every area is named the same way for everyone) ----
const cache = new Map();
async function overpassPlaces(env, lat, lng) {
  const la = Math.round(lat * 50) / 50, ln = Math.round(lng * 50) / 50, key = la + ',' + ln, hit = cache.get(key);
  if (hit && hit.t > Date.now() - 6 * HOUR) return hit.v;
  const qy = '[out:json][timeout:12];node["place"~"^(suburb|neighbourhood|town|city|village|township)$"]["name"](around:15000,' + la + ',' + ln + ');out 80;';
  let r; try { r = await fetch((env.OVERPASS_URL || 'https://overpass-api.de/api/interpreter') + '?data=' + encodeURIComponent(qy), { headers: { 'user-agent': 'Siza/0.17 (+https://siza-app.pages.dev)' }, signal: AbortSignal.timeout(10000) }); } catch (_) { r = null; }
  if (!r || !r.ok) return hit ? hit.v : [];
  let d; try { d = await r.json(); } catch (_) { return []; }
  const seen = new Set(), out = [];
  for (const e of (d.elements || [])) {
    const t = e.tags || {}, name = cleanName(t.name);
    if (!name || name.length < 3 || e.lat == null || !inSA(e.lat, e.lon) || seen.has(name.toLowerCase())) continue;
    seen.add(name.toLowerCase()); out.push({ id: 'area-n' + e.id, name, lat: e.lat, lng: e.lon, place: t.place });
  }
  cache.set(key, { t: Date.now(), v: out }); if (cache.size > 200) cache.delete(cache.keys().next().value);
  return out;
}
async function upsertAreas(env, list) {
  if (!list.length) return;
  await env.DB.batch(list.map(a => env.DB.prepare("INSERT OR IGNORE INTO chat_rooms (id, kind, name, lat, lng, created_at) VALUES (?, 'area', ?, ?, ?, ?)").bind(a.id, a.name, a.lat, a.lng, Date.now())));
}
async function summaries(env, me, ids) {
  if (!ids.length) return {};
  const ph = ids.map(() => '?').join(',');
  const { results } = await env.DB.prepare(
    "SELECT r.id, r.kind, r.name, r.parent, r.join_mode, " +
    "(SELECT COUNT(*) FROM chat_members c WHERE c.room_id = r.id) AS members, " +
    "(SELECT MAX(ts) FROM chat_messages m WHERE m.room_id = r.id AND m.status = 'ok') AS last_ts, " +
    "(SELECT body FROM chat_messages m WHERE m.room_id = r.id AND m.status = 'ok' AND m.user_id NOT IN (SELECT blocked_id FROM chat_blocks WHERE user_id = ?) ORDER BY m.id DESC LIMIT 1) AS preview, " +
    "(SELECT COUNT(*) FROM chat_messages m WHERE m.room_id = r.id AND m.status = 'ok' AND m.id > COALESCE(mem.last_read, 0) AND m.user_id != ?) AS unread, " +
    "mem.role AS role, (SELECT status FROM chat_requests q WHERE q.room_id = r.id AND q.user_id = ?) AS req " +
    "FROM chat_rooms r LEFT JOIN chat_members mem ON mem.room_id = r.id AND mem.user_id = ? WHERE r.id IN (" + ph + ")").bind(me.id, me.id, me.id, me.id, ...ids).all();
  const out = {};
  for (const r of results) out[r.id] = { id: r.id, kind: r.kind, name: r.name, parent: r.parent, members: r.members, last_ts: r.last_ts, preview: r.preview ? r.preview.slice(0, 90) : null, unread: r.unread || 0, joined: !!r.role, role: r.role || null, request: r.req || null, approval: r.join_mode === 'approval' };
  return out;
}
async function withWatches(env, me, areas) {
  const ids = areas.map(a => a.id), ph = ids.map(() => '?').join(',');
  const { results } = ids.length ? await env.DB.prepare("SELECT id FROM chat_rooms WHERE kind = 'watch' AND status = 'open' AND parent IN (" + ph + ")").bind(...ids).all() : { results: [] };
  const sm = await summaries(env, me, [...ids, ...results.map(r => r.id)]);
  return areas.map(a => ({ ...sm[a.id], dist_km: a.dist == null ? undefined : Math.round(a.dist * 10) / 10, watches: Object.values(sm).filter(x => x.kind === 'watch' && x.parent === a.id).map(x => ({ id: x.id, name: x.name, members: x.members, joined: x.joined, request: x.request })) })).filter(x => x.id);
}
async function nearby(request, env, H, me) {
  const u = new URL(request.url), lat = Number(u.searchParams.get('lat')), lng = Number(u.searchParams.get('lng'));
  if (!inSA(lat, lng)) return H.fail('out_of_area');
  const list = (await overpassPlaces(env, lat, lng)).map(a => ({ ...a, dist: km(lat, lng, a.lat, a.lng) })).sort((a, b) => a.dist - b.dist).slice(0, 10);
  await upsertAreas(env, list);
  return H.json({ areas: await withWatches(env, me, list) });
}
async function search(request, env, H, me) {
  const q = (new URL(request.url).searchParams.get('q') || '').trim().replace(/\s+/g, ' ');
  if (q.length < 3 || q.length > 60) return H.fail('bad_query');
  let r; try { r = await fetch((env.NOMINATIM_URL || 'https://nominatim.openstreetmap.org/search') + '?format=jsonv2&limit=8&countrycodes=za&featureType=settlement&q=' + encodeURIComponent(q), { headers: { 'user-agent': 'Siza/0.17 (+https://siza-app.pages.dev)', 'accept-language': 'en' }, signal: AbortSignal.timeout(8000) }); } catch (_) { r = null; }
  if (!r || !r.ok) return H.fail('upstream', 502);
  let d; try { d = await r.json(); } catch (_) { return H.fail('upstream', 502); }
  const seen = new Set(), list = [];
  for (const x of (Array.isArray(d) ? d : [])) {
    const la = +x.lat, ln = +x.lon, name = cleanName(x.name || String(x.display_name || '').split(',')[0]);
    if ((x.category || x.class) !== 'place' || !x.osm_id || !name || !inSA(la, ln)) continue;
    const id = 'area-' + (x.osm_type === 'node' ? 'n' : x.osm_type === 'relation' ? 'r' : 'w') + x.osm_id;
    if (seen.has(id)) continue; seen.add(id); list.push({ id, name, lat: la, lng: ln, sub: String(x.display_name || '').split(',').slice(1, 3).join(',').trim().slice(0, 60) });
  }
  await upsertAreas(env, list);
  const sm = await withWatches(env, me, list);
  return H.json({ areas: sm.map(a => ({ ...a, sub: (list.find(l => l.id === a.id) || {}).sub })) });
}

async function rooms(env, H, me) {
  const { results } = await env.DB.prepare("SELECT r.id FROM chat_rooms r LEFT JOIN chat_members mem ON mem.room_id = r.id AND mem.user_id = ? WHERE r.status = 'open' AND (r.kind = 'topic' OR mem.user_id IS NOT NULL) ORDER BY r.kind, r.name").bind(me.id).all();
  const sm = await summaries(env, me, results.map(r => r.id));
  return H.json({ rooms: results.map(r => sm[r.id]).filter(Boolean), limits: { areas: MAX_AREAS, used: await areaCount(env, me.id) } });
}

async function hood(request, env, H, me) { // kept for build 025 clients
  const b = await H.readJson(request);
  const lat = Number(b && b.lat), lng = Number(b && b.lng);
  if (!inSA(lat, lng)) return H.fail('out_of_area');
  const ci = Math.floor(lat / CELL), cj = Math.floor(lng / CELL), id = 'hood-' + ci + '_' + cj;
  const name = cleanName(b && b.name) || 'Neighbourhood';
  if (await areaCount(env, me.id) >= MAX_AREAS && !(await isMember(env, id, me.id))) return H.fail('area_limit', 409);
  await env.DB.prepare("INSERT OR IGNORE INTO chat_rooms (id, kind, name, ci, cj, created_at) VALUES (?, 'hood', ?, ?, ?, ?)").bind(id, name, ci, cj, Date.now()).run();
  await env.DB.prepare('INSERT OR IGNORE INTO chat_members (room_id, user_id, joined_at) VALUES (?, ?, ?)').bind(id, me.id, Date.now()).run();
  const r = await env.DB.prepare('SELECT id, kind, name FROM chat_rooms WHERE id = ?').bind(id).first();
  return H.json({ room: r });
}

// join (or ask to join). Open area rooms need you to be there; watch rooms need a watch admin to say yes.
async function joinRoom(env, H, me, room, body, leave) {
  if (leave) { await env.DB.prepare('DELETE FROM chat_members WHERE room_id = ? AND user_id = ?').bind(room.id, me.id).run(); return H.json({ ok: true }); }
  const mem = await isMember(env, room.id, me.id);
  if (mem) return H.json({ ok: true, alias: await aliasFor(env, H, me.id, room.id) });
  if (room.kind === 'topic') { await env.DB.prepare('INSERT OR IGNORE INTO chat_members (room_id, user_id, joined_at, last_read) VALUES (?, ?, ?, (SELECT COALESCE(MAX(id), 0) FROM chat_messages WHERE room_id = ?))').bind(room.id, me.id, Date.now(), room.id).run(); return H.json({ ok: true, alias: await aliasFor(env, H, me.id, room.id) }); }
  if (room.kind === 'hood') return H.fail('not_found', 404);
  if (await env.DB.prepare('SELECT 1 AS x FROM chat_bans WHERE room_id = ? AND user_id = ?').bind(room.id, me.id).first()) return H.fail('not_found', 404);
  const la = Number(body && body.lat), ln = Number(body && body.lng);
  if (!inSA(la, ln) || room.lat == null || km(la, ln, room.lat, room.lng) > JOIN_KM) return H.fail('too_far', 403);
  if (await areaCount(env, me.id) >= MAX_AREAS) return H.fail('area_limit', 409);
  if (room.kind === 'area') {
    await env.DB.prepare('INSERT OR IGNORE INTO chat_members (room_id, user_id, joined_at, last_read) VALUES (?, ?, ?, (SELECT COALESCE(MAX(id), 0) FROM chat_messages WHERE room_id = ?))').bind(room.id, me.id, Date.now(), room.id).run();
    return H.json({ ok: true, alias: await aliasFor(env, H, me.id, room.id) });
  }
  // watch room: approval needed
  if (await youngAccount(env, me.id)) return H.fail('account_too_new', 403);
  const pend = await env.DB.prepare("SELECT COUNT(*) AS n FROM chat_requests WHERE user_id = ? AND status = 'pending'").bind(me.id).first();
  if (pend.n >= MAX_PENDING) return H.fail('too_many_requests', 429);
  await env.DB.prepare("INSERT INTO chat_requests (room_id, user_id, ts) VALUES (?, ?, ?) ON CONFLICT (room_id, user_id) DO UPDATE SET ts = excluded.ts WHERE status = 'pending'").bind(room.id, me.id, Date.now()).run();
  return H.json({ ok: true, pending: true });
}

async function list(request, env, H, me, id) {
  const room = await getRoom(env, id); if (!room) return H.fail('not_found', 404);
  const mem = await isMember(env, id, me.id);
  if (!mem && room.kind !== 'area') return H.fail('not_found', 404); // open area rooms can be read before joining; everything else is members only
  const since = Math.max(0, parseInt(new URL(request.url).searchParams.get('since') || '0', 10) || 0);
  const { results } = await env.DB.prepare(
    "SELECT m.id, m.user_id, m.body, m.reply_to, m.ts, m.official FROM chat_messages m WHERE m.room_id = ? AND m.id > ? AND m.status = 'ok' " +
    'AND m.user_id NOT IN (SELECT blocked_id FROM chat_blocks WHERE user_id = ?) ORDER BY m.id DESC LIMIT 60'
  ).bind(id, since, me.id).all();
  results.reverse();
  const cache = {}, out = [];
  for (const m of results) {
    cache[m.user_id] = cache[m.user_id] || await aliasFor(env, H, m.user_id, id);
    out.push({ id: m.id, alias: cache[m.user_id], body: m.body, reply_to: m.reply_to, ts: m.ts, mine: m.user_id === me.id, official: !!m.official });
  }
  if (mem && results.length) await env.DB.prepare('UPDATE chat_members SET last_read = MAX(last_read, ?) WHERE room_id = ? AND user_id = ?').bind(results[results.length - 1].id, id, me.id).run();
  return H.json({ messages: out, me: await aliasFor(env, H, me.id, id), member: !!mem, role: mem ? mem.role : null, name: room.name, kind: room.kind });
}

async function post(request, env, H, me, id) {
  const room = await getRoom(env, id); if (!room) return H.fail('not_found', 404);
  const b = await H.readJson(request);
  if (!b || typeof b.body !== 'string') return H.fail('bad_request');
  let mem = await isMember(env, id, me.id);
  if (!mem) { // posting in an open area room joins it (needs you to be there, and a free slot)
    if (room.kind !== 'area') return H.fail('not_found', 404);
    const j = await joinRoom(env, H, me, room, b, false); if (j.status !== 200) return j;
    mem = { role: 'member' };
  }
  if (b.body.length > MAX_LEN * 2) return H.fail('too_long');
  const s = scrub(b.body);
  if (!s.text || s.text.replace(/\[[^\]]*\]/g, '').trim().length < 1) return H.fail('empty');
  if (s.text.length > MAX_LEN) return H.fail('too_long');
  const official = b.official === true && mem.role === 'admin' ? 1 : 0;
  const now = Date.now();
  const r1 = await env.DB.prepare('SELECT COUNT(*) AS n FROM chat_messages WHERE user_id = ? AND ts > ?').bind(me.id, now - 60000).first();
  const r2 = await env.DB.prepare('SELECT COUNT(*) AS n FROM chat_messages WHERE user_id = ? AND ts > ?').bind(me.id, now - HOUR).first();
  if (r1.n >= PER_MIN || r2.n >= PER_HOUR) return H.fail('slow_down', 429);
  const dup = await env.DB.prepare('SELECT 1 AS x FROM chat_messages WHERE user_id = ? AND room_id = ? AND body = ? AND ts > ?').bind(me.id, id, s.text, now - 30000).first();
  if (dup) return H.fail('duplicate', 429);
  let reply = null;
  if (Number.isInteger(b.reply_to)) { const p = await env.DB.prepare('SELECT id FROM chat_messages WHERE id = ? AND room_id = ?').bind(b.reply_to, id).first(); reply = p ? p.id : null; }
  const res = await env.DB.prepare('INSERT INTO chat_messages (room_id, user_id, body, reply_to, ts, official) VALUES (?, ?, ?, ?, ?, ?)').bind(id, me.id, s.text, reply, now, official).run();
  env.DB.prepare('DELETE FROM chat_messages WHERE ts < ?').bind(now - KEEP_DAYS * 86400000).run().catch(() => {});
  return H.json({ id: res.meta.last_row_id, cleaned: s.changed, joined: true });
}

async function msgRoom(env, mid) { return env.DB.prepare('SELECT id, room_id, user_id FROM chat_messages WHERE id = ?').bind(mid).first(); }
async function report(env, H, me, mid) {
  const m = await msgRoom(env, mid), room = m && await getRoom(env, m.room_id);
  if (!m || !room || m.user_id === me.id || !((await isMember(env, m.room_id, me.id)) || room.kind === 'area')) return H.fail('not_found', 404);
  await env.DB.prepare('INSERT OR IGNORE INTO chat_reports (msg_id, reporter, ts) VALUES (?, ?, ?)').bind(mid, me.id, Date.now()).run();
  const n = await env.DB.prepare('SELECT COUNT(*) AS n FROM chat_reports WHERE msg_id = ?').bind(mid).first();
  if (n.n >= HIDE_AT) await env.DB.prepare("UPDATE chat_messages SET status = 'reported' WHERE id = ? AND status = 'ok'").bind(mid).run();
  return H.json({ ok: true });
}
async function block(env, H, me, mid) {
  const m = await msgRoom(env, mid), room = m && await getRoom(env, m.room_id);
  if (!m || !room || m.user_id === me.id || !((await isMember(env, m.room_id, me.id)) || room.kind === 'area')) return H.fail('not_found', 404);
  await env.DB.prepare('INSERT OR IGNORE INTO chat_blocks (user_id, blocked_id, ts) VALUES (?, ?, ?)').bind(me.id, m.user_id, Date.now()).run();
  return H.json({ ok: true });
}
async function remove(env, H, me, mid) {
  const m = await msgRoom(env, mid); if (!m) return H.json({ ok: true });
  const mem = await isMember(env, m.room_id, me.id);
  if (m.user_id === me.id || (mem && mem.role === 'admin')) await env.DB.prepare("UPDATE chat_messages SET status = 'deleted' WHERE id = ?").bind(mid).run();
  else return H.fail('forbidden', 403);
  return H.json({ ok: true });
}
async function kick(env, H, me, mid) { // watch admin removes a member and bans them from that room
  const m = await msgRoom(env, mid), mem = m && await isMember(env, m.room_id, me.id);
  if (!m || !mem || mem.role !== 'admin' || m.user_id === me.id) return H.fail('forbidden', 403);
  await env.DB.batch([
    env.DB.prepare('DELETE FROM chat_members WHERE room_id = ? AND user_id = ?').bind(m.room_id, m.user_id),
    env.DB.prepare('INSERT OR IGNORE INTO chat_bans (room_id, user_id, ts) VALUES (?, ?, ?)').bind(m.room_id, m.user_id, Date.now()),
    env.DB.prepare("UPDATE chat_messages SET status = 'removed' WHERE room_id = ? AND user_id = ?").bind(m.room_id, m.user_id)]);
  return H.json({ ok: true });
}
async function wipe(env, H, me) {
  await env.DB.batch([
    env.DB.prepare('DELETE FROM chat_messages WHERE user_id = ?').bind(me.id), env.DB.prepare('DELETE FROM chat_members WHERE user_id = ?').bind(me.id),
    env.DB.prepare('DELETE FROM chat_blocks WHERE user_id = ?').bind(me.id), env.DB.prepare('DELETE FROM chat_reports WHERE reporter = ?').bind(me.id),
    env.DB.prepare("DELETE FROM chat_requests WHERE user_id = ? AND status = 'pending'").bind(me.id)
  ]);
  return H.json({ ok: true });
}

// ---- verified neighbourhood watches ----
async function watchCounts(env, uid, area) {
  const mine = await env.DB.prepare("SELECT COUNT(*) AS n FROM watch_apps WHERE user_id = ? AND status = 'approved'").bind(uid).first();
  const here = await env.DB.prepare("SELECT COUNT(*) AS n FROM chat_rooms WHERE kind = 'watch' AND parent = ? AND status = 'open'").bind(area).first();
  return { mine: mine.n, here: here.n };
}
async function apply(request, env, H, me) {
  const b = await H.readJson(request); if (!b) return H.fail('bad_request');
  const area = await getRoom(env, String(b.area_id || '')); if (!area || area.kind !== 'area') return H.fail('not_found', 404);
  const la = Number(b.lat), ln = Number(b.lng);
  if (!inSA(la, ln) || km(la, ln, area.lat, area.lng) > JOIN_KM) return H.fail('too_far', 403);
  if (await youngAccount(env, me.id)) return H.fail('account_too_new', 403);
  const org = cleanName(b.org); if (org.length < 4) return H.fail('bad_name');
  const note = scrub(String(b.note || '').slice(0, 400)).text;
  const c = await watchCounts(env, me.id, area.id);
  if (c.mine >= MAX_WATCHES_PER_ADMIN) return H.fail('watch_limit', 409);
  if (c.here >= MAX_WATCHES_PER_AREA) return H.fail('area_watch_limit', 409);
  if (await env.DB.prepare("SELECT 1 AS x FROM watch_apps WHERE user_id = ? AND status = 'pending'").bind(me.id).first()) return H.fail('already_pending', 409);
  const r = await env.DB.prepare('INSERT INTO watch_apps (user_id, area_id, org, note, ts) VALUES (?, ?, ?, ?, ?)').bind(me.id, area.id, org, note, Date.now()).run();
  return H.json({ ok: true, id: r.meta.last_row_id });
}
async function requests(env, H, me, id) {
  const mem = await isMember(env, id, me.id); if (!mem || mem.role !== 'admin') return H.fail('forbidden', 403);
  const { results } = await env.DB.prepare("SELECT id, user_id, ts FROM chat_requests WHERE room_id = ? AND status = 'pending' ORDER BY ts LIMIT 50").bind(id).all();
  const out = []; for (const r of results) out.push({ id: r.id, alias: await aliasFor(env, H, r.user_id, id), ts: r.ts });
  return H.json({ requests: out });
}
async function decide(request, env, H, me, rid) {
  const b = await H.readJson(request), q = await env.DB.prepare("SELECT id, room_id, user_id FROM chat_requests WHERE id = ? AND status = 'pending'").bind(rid).first();
  const mem = q && await isMember(env, q.room_id, me.id);
  if (!b || !q || !mem || mem.role !== 'admin') return H.fail('forbidden', 403);
  const room = await getRoom(env, q.room_id);
  if (b.action === 'approve') {
    const n = (await env.DB.prepare('SELECT COUNT(*) AS n FROM chat_members WHERE room_id = ?').bind(q.room_id).first()).n;
    if (room.max_members && n >= room.max_members) return H.fail('room_full', 409);
    if (await areaCount(env, q.user_id) >= MAX_AREAS) { await env.DB.prepare("UPDATE chat_requests SET status = 'denied' WHERE id = ?").bind(rid).run(); return H.fail('member_at_limit', 409); }
    await env.DB.batch([env.DB.prepare("UPDATE chat_requests SET status = 'approved' WHERE id = ?").bind(rid),
      env.DB.prepare('INSERT OR IGNORE INTO chat_members (room_id, user_id, joined_at, last_read) VALUES (?, ?, ?, (SELECT COALESCE(MAX(id), 0) FROM chat_messages WHERE room_id = ?))').bind(q.room_id, q.user_id, Date.now(), q.room_id)]);
  } else if (b.action === 'deny' || b.action === 'ban') {
    await env.DB.prepare("UPDATE chat_requests SET status = 'denied' WHERE id = ?").bind(rid).run();
    if (b.action === 'ban') await env.DB.prepare('INSERT OR IGNORE INTO chat_bans (room_id, user_id, ts) VALUES (?, ?, ?)').bind(q.room_id, q.user_id, Date.now()).run();
  } else return H.fail('invalid');
  return H.json({ ok: true });
}

export async function handleChat(request, env, path, H, me) {
  await ensureChat(env);
  const m = request.method; let x;
  if (path === '/rooms' && m === 'GET') return rooms(env, H, me);
  if (path === '/nearby' && m === 'GET') return nearby(request, env, H, me);
  if (path === '/search' && m === 'GET') return search(request, env, H, me);
  if (path === '/hood' && m === 'POST') return hood(request, env, H, me);
  if (path === '/watch/apply' && m === 'POST') return apply(request, env, H, me);
  if (path === '/mine' && m === 'DELETE') return wipe(env, H, me);
  if ((x = path.match(/^\/rooms\/([\w-]{3,40})\/(join|leave)$/)) && m === 'POST') {
    const room = await getRoom(env, x[1]); if (!room) return H.fail('not_found', 404);
    return joinRoom(env, H, me, room, await H.readJson(request).catch(() => null), x[2] === 'leave');
  }
  if ((x = path.match(/^\/rooms\/([\w-]{3,40})\/requests$/)) && m === 'GET') return requests(env, H, me, x[1]);
  if ((x = path.match(/^\/requests\/(\d{1,12})$/)) && m === 'POST') return decide(request, env, H, me, +x[1]);
  if ((x = path.match(/^\/rooms\/([\w-]{3,40})\/messages$/))) { if (m === 'GET') return list(request, env, H, me, x[1]); if (m === 'POST') return post(request, env, H, me, x[1]); }
  if ((x = path.match(/^\/messages\/(\d{1,12})\/(report|block|delete|kick)$/)) && m === 'POST') { const i = +x[1]; return x[2] === 'report' ? report(env, H, me, i) : x[2] === 'block' ? block(env, H, me, i) : x[2] === 'kick' ? kick(env, H, me, i) : remove(env, H, me, i); }
  return H.fail('not_found', 404);
}

// moderation by Siza staff: reported messages, and approving neighbourhood watches
async function makeWatch(env, appId, area, org, ownerId) {
  const id = 'watch-' + (appId || crypto.randomUUID().slice(0, 8));
  await env.DB.prepare("INSERT OR IGNORE INTO chat_rooms (id, kind, name, lat, lng, parent, join_mode, max_members, created_at) VALUES (?, 'watch', ?, ?, ?, ?, 'approval', ?, ?)").bind(id, org, area.lat, area.lng, area.id, WATCH_MAX_MEMBERS, Date.now()).run();
  if (ownerId) await env.DB.prepare("INSERT OR REPLACE INTO chat_members (room_id, user_id, joined_at, role) VALUES (?, ?, ?, 'admin')").bind(id, ownerId, Date.now()).run();
  return id;
}
export async function handleChatAdmin(request, env, sub, method, H) {
  await ensureChat(env); let x;
  if (sub === '/reported' && method === 'GET') {
    const { results } = await env.DB.prepare(
      "SELECT m.id, m.room_id, m.user_id, m.body, m.ts, m.status, (SELECT COUNT(*) FROM chat_reports r WHERE r.msg_id = m.id) AS reports FROM chat_messages m " +
      "WHERE m.status = 'reported' OR m.id IN (SELECT msg_id FROM chat_reports) ORDER BY reports DESC, m.id DESC LIMIT 100").all();
    const out = []; for (const r of results) out.push({ id: r.id, room: r.room_id, alias: await aliasFor(env, H, r.user_id, r.room_id), user_id: r.user_id, body: r.body, ts: r.ts, status: r.status, reports: r.reports });
    return H.json({ messages: out });
  }
  if ((x = sub.match(/^\/messages\/(\d{1,12})$/)) && method === 'POST') {
    const b = await H.readJson(request);
    if (!b || !['ok', 'removed'].includes(b.status)) return H.fail('invalid');
    if (b.status === 'ok') await env.DB.prepare('DELETE FROM chat_reports WHERE msg_id = ?').bind(+x[1]).run();
    await env.DB.prepare('UPDATE chat_messages SET status = ? WHERE id = ?').bind(b.status, +x[1]).run();
    return H.json({ ok: true });
  }
  if (sub === '/watches' && method === 'GET') {
    const st = new URL(request.url).searchParams.get('status') || 'pending';
    const { results } = await env.DB.prepare("SELECT w.id, w.org, w.note, w.ts, w.status, w.room_id, w.user_id, r.name AS area, u.pseudonym, u.banned, (SELECT COUNT(*) FROM watch_apps o WHERE o.user_id = w.user_id AND o.status = 'approved') AS owns FROM watch_apps w JOIN chat_rooms r ON r.id = w.area_id JOIN map_users u ON u.id = w.user_id WHERE w.status = ? ORDER BY w.ts DESC LIMIT 100").bind(st).all();
    return H.json({ watches: results, limits: { per_admin: MAX_WATCHES_PER_ADMIN, per_area: MAX_WATCHES_PER_AREA, max_members: WATCH_MAX_MEMBERS, areas_per_member: MAX_AREAS } });
  }
  if ((x = sub.match(/^\/watches\/(\d{1,12})$/)) && method === 'POST') {
    const b = await H.readJson(request), a = await env.DB.prepare("SELECT * FROM watch_apps WHERE id = ? AND status = 'pending'").bind(+x[1]).first();
    if (!a || !b || !['approved', 'rejected'].includes(b.status)) return H.fail('invalid');
    if (b.status === 'approved') {
      const area = await getRoom(env, a.area_id), c = await watchCounts(env, a.user_id, a.area_id);
      if (!area) return H.fail('not_found', 404);
      if (c.mine >= MAX_WATCHES_PER_ADMIN) return H.fail('watch_limit', 409);
      if (c.here >= MAX_WATCHES_PER_AREA) return H.fail('area_watch_limit', 409);
      const rid = await makeWatch(env, a.id, area, a.org, a.user_id);
      await env.DB.prepare("UPDATE watch_apps SET status = 'approved', room_id = ? WHERE id = ?").bind(rid, a.id).run();
    } else await env.DB.prepare("UPDATE watch_apps SET status = 'rejected' WHERE id = ?").bind(a.id).run();
    return H.json({ ok: true });
  }
  if (sub === '/watches/create' && method === 'POST') { // staff add a watch directly (no owner yet; staff moderate until one is named)
    const b = await H.readJson(request), area = b && await getRoom(env, String(b.area_id || '')), org = cleanName(b && b.org);
    if (!area || area.kind !== 'area' || org.length < 4) return H.fail('invalid');
    if ((await watchCounts(env, '', area.id)).here >= MAX_WATCHES_PER_AREA) return H.fail('area_watch_limit', 409);
    return H.json({ ok: true, room: await makeWatch(env, null, area, org, null) });
  }
  return H.fail('not_found', 404);
}
