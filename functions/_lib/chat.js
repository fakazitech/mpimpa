// Siza chat (build 025). Neighbourhood and topic rooms, polling, no direct messages, no images.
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
    ...TOPICS.map(([id, name]) => q("INSERT OR IGNORE INTO chat_rooms (id, kind, name, created_at) VALUES (?, 'topic', ?, ?)").bind(id, name, 0))
  ]);
  ok = true;
}
const isMember = (env, room, uid) => env.DB.prepare('SELECT 1 AS x FROM chat_members WHERE room_id = ? AND user_id = ?').bind(room, uid).first();

async function rooms(env, H, me) {
  const { results } = await env.DB.prepare(
    "SELECT r.id, r.kind, r.name, " +
    "(SELECT COUNT(*) FROM chat_members c WHERE c.room_id = r.id) AS members, " +
    "(SELECT MAX(ts) FROM chat_messages m WHERE m.room_id = r.id AND m.status = 'ok') AS last_ts, " +
    "(SELECT COUNT(*) FROM chat_messages m WHERE m.room_id = r.id AND m.status = 'ok' AND m.id > mem.last_read AND m.user_id != ?) AS unread, " +
    "CASE WHEN mem.user_id IS NULL THEN 0 ELSE 1 END AS joined " +
    "FROM chat_rooms r LEFT JOIN chat_members mem ON mem.room_id = r.id AND mem.user_id = ? " +
    "WHERE r.status = 'open' AND (r.kind = 'topic' OR mem.user_id IS NOT NULL) ORDER BY joined DESC, r.kind DESC, r.name"
  ).bind(me.id, me.id).all();
  return H.json({ rooms: results.map(r => ({ ...r, joined: !!r.joined })) });
}

async function hood(request, env, H, me) {
  const b = await H.readJson(request);
  const lat = Number(b && b.lat), lng = Number(b && b.lng);
  if (!isFinite(lat) || !isFinite(lng) || lat < -35 || lat > -22 || lng < 16 || lng > 33) return H.fail('out_of_area');
  const ci = Math.floor(lat / CELL), cj = Math.floor(lng / CELL), id = 'hood-' + ci + '_' + cj;
  let name = scrub(String((b && b.name) || '')).text.replace(/\[[^\]]*\]/g, '').replace(/[^\p{L}\p{N} ,'’.-]/gu, '').trim().slice(0, 40) || 'Neighbourhood';
  await env.DB.prepare("INSERT OR IGNORE INTO chat_rooms (id, kind, name, ci, cj, created_at) VALUES (?, 'hood', ?, ?, ?, ?)").bind(id, name, ci, cj, Date.now()).run();
  await env.DB.prepare('INSERT OR IGNORE INTO chat_members (room_id, user_id, joined_at) VALUES (?, ?, ?)').bind(id, me.id, Date.now()).run();
  const r = await env.DB.prepare('SELECT id, kind, name FROM chat_rooms WHERE id = ?').bind(id).first();
  return H.json({ room: r }); // the cell is never returned, only the id
}

async function join(env, H, me, id, leave) {
  const r = await env.DB.prepare("SELECT id, kind FROM chat_rooms WHERE id = ? AND status = 'open'").bind(id).first();
  if (!r) return H.fail('not_found', 404);
  if (leave) await env.DB.prepare('DELETE FROM chat_members WHERE room_id = ? AND user_id = ?').bind(id, me.id).run();
  else await env.DB.prepare('INSERT OR IGNORE INTO chat_members (room_id, user_id, joined_at, last_read) VALUES (?, ?, ?, (SELECT COALESCE(MAX(id), 0) FROM chat_messages WHERE room_id = ?))').bind(id, me.id, Date.now(), id).run();
  return H.json({ ok: true, alias: await aliasFor(env, H, me.id, id) });
}

async function list(request, env, H, me, id) {
  if (!(await isMember(env, id, me.id))) return H.fail('not_found', 404);
  const since = Math.max(0, parseInt(new URL(request.url).searchParams.get('since') || '0', 10) || 0);
  const { results } = await env.DB.prepare(
    "SELECT m.id, m.user_id, m.body, m.reply_to, m.ts FROM chat_messages m WHERE m.room_id = ? AND m.id > ? AND m.status = 'ok' " +
    'AND m.user_id NOT IN (SELECT blocked_id FROM chat_blocks WHERE user_id = ?) ORDER BY m.id DESC LIMIT 60'
  ).bind(id, since, me.id).all();
  results.reverse();
  const cache = {};
  const out = [];
  for (const m of results) {
    cache[m.user_id] = cache[m.user_id] || await aliasFor(env, H, m.user_id, id);
    out.push({ id: m.id, alias: cache[m.user_id], body: m.body, reply_to: m.reply_to, ts: m.ts, mine: m.user_id === me.id });
  }
  const top = results.length ? results[results.length - 1].id : null;
  if (top) await env.DB.prepare('UPDATE chat_members SET last_read = MAX(last_read, ?) WHERE room_id = ? AND user_id = ?').bind(top, id, me.id).run();
  return H.json({ messages: out, me: await aliasFor(env, H, me.id, id) });
}

async function post(request, env, H, me, id) {
  if (!(await isMember(env, id, me.id))) return H.fail('not_found', 404);
  const b = await H.readJson(request);
  if (!b || typeof b.body !== 'string') return H.fail('bad_request');
  if (b.body.length > MAX_LEN * 2) return H.fail('too_long');
  const s = scrub(b.body);
  if (!s.text || s.text.replace(/\[[^\]]*\]/g, '').trim().length < 1) return H.fail('empty');
  if (s.text.length > MAX_LEN) return H.fail('too_long');
  const now = Date.now();
  const r1 = await env.DB.prepare('SELECT COUNT(*) AS n FROM chat_messages WHERE user_id = ? AND ts > ?').bind(me.id, now - 60000).first();
  const r2 = await env.DB.prepare('SELECT COUNT(*) AS n FROM chat_messages WHERE user_id = ? AND ts > ?').bind(me.id, now - HOUR).first();
  if (r1.n >= PER_MIN || r2.n >= PER_HOUR) return H.fail('slow_down', 429);
  const dup = await env.DB.prepare('SELECT 1 AS x FROM chat_messages WHERE user_id = ? AND room_id = ? AND body = ? AND ts > ?').bind(me.id, id, s.text, now - 30000).first();
  if (dup) return H.fail('duplicate', 429);
  let reply = null;
  if (Number.isInteger(b.reply_to)) { const p = await env.DB.prepare('SELECT id FROM chat_messages WHERE id = ? AND room_id = ?').bind(b.reply_to, id).first(); reply = p ? p.id : null; }
  const res = await env.DB.prepare('INSERT INTO chat_messages (room_id, user_id, body, reply_to, ts) VALUES (?, ?, ?, ?, ?)').bind(id, me.id, s.text, reply, now).run();
  env.DB.prepare('DELETE FROM chat_messages WHERE ts < ?').bind(now - KEEP_DAYS * 86400000).run().catch(() => {}); // retention
  return H.json({ id: res.meta.last_row_id, cleaned: s.changed });
}

async function report(env, H, me, mid) {
  const m = await env.DB.prepare('SELECT id, room_id, user_id FROM chat_messages WHERE id = ?').bind(mid).first();
  if (!m || !(await isMember(env, m.room_id, me.id)) || m.user_id === me.id) return H.fail('not_found', 404);
  await env.DB.prepare('INSERT OR IGNORE INTO chat_reports (msg_id, reporter, ts) VALUES (?, ?, ?)').bind(mid, me.id, Date.now()).run();
  const n = await env.DB.prepare('SELECT COUNT(*) AS n FROM chat_reports WHERE msg_id = ?').bind(mid).first();
  if (n.n >= HIDE_AT) await env.DB.prepare("UPDATE chat_messages SET status = 'reported' WHERE id = ? AND status = 'ok'").bind(mid).run();
  return H.json({ ok: true });
}
async function block(env, H, me, mid) {
  const m = await env.DB.prepare('SELECT room_id, user_id FROM chat_messages WHERE id = ?').bind(mid).first();
  if (!m || !(await isMember(env, m.room_id, me.id)) || m.user_id === me.id) return H.fail('not_found', 404);
  await env.DB.prepare('INSERT OR IGNORE INTO chat_blocks (user_id, blocked_id, ts) VALUES (?, ?, ?)').bind(me.id, m.user_id, Date.now()).run();
  return H.json({ ok: true });
}
async function remove(env, H, me, mid) {
  await env.DB.prepare("UPDATE chat_messages SET status = 'deleted' WHERE id = ? AND user_id = ?").bind(mid, me.id).run();
  return H.json({ ok: true });
}
async function wipe(env, H, me) { // POPIA: delete everything this member wrote
  await env.DB.batch([
    env.DB.prepare('DELETE FROM chat_messages WHERE user_id = ?').bind(me.id), env.DB.prepare('DELETE FROM chat_members WHERE user_id = ?').bind(me.id),
    env.DB.prepare('DELETE FROM chat_blocks WHERE user_id = ?').bind(me.id), env.DB.prepare('DELETE FROM chat_reports WHERE reporter = ?').bind(me.id)
  ]);
  return H.json({ ok: true });
}

export async function handleChat(request, env, path, H, me) {
  await ensureChat(env);
  const m = request.method; let x;
  if (path === '/rooms' && m === 'GET') return rooms(env, H, me);
  if (path === '/hood' && m === 'POST') return hood(request, env, H, me);
  if (path === '/mine' && m === 'DELETE') return wipe(env, H, me);
  if ((x = path.match(/^\/rooms\/([\w-]{3,40})\/(join|leave)$/)) && m === 'POST') return join(env, H, me, x[1], x[2] === 'leave');
  if ((x = path.match(/^\/rooms\/([\w-]{3,40})\/messages$/))) { if (m === 'GET') return list(request, env, H, me, x[1]); if (m === 'POST') return post(request, env, H, me, x[1]); }
  if ((x = path.match(/^\/messages\/(\d{1,12})\/(report|block|delete)$/)) && m === 'POST') { const i = +x[1]; return x[2] === 'report' ? report(env, H, me, i) : x[2] === 'block' ? block(env, H, me, i) : remove(env, H, me, i); }
  return H.fail('not_found', 404);
}

// moderation: moderators see the room alias, never a real name (there is none), and can remove or ban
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
  return H.fail('not_found', 404);
}
