// Neighbourhood chat: a message is seen by people within 5 km of where it was posted. Pseudonymous, scrubbed, rate limited, community flagged.
import { scrub } from './text.js';
const KM = 5, DAY = 86400000, KEEP = 7 * DAY, HOUR = 3600000;
let ready = false;
async function ensure(env) {
  if (ready) return;
  await env.DB.prepare("CREATE TABLE IF NOT EXISTS map_chat (id TEXT PRIMARY KEY, user_id TEXT NOT NULL, lat REAL NOT NULL, lng REAL NOT NULL, text TEXT NOT NULL, ts INTEGER NOT NULL, status TEXT NOT NULL DEFAULT 'ok')").run();
  await env.DB.prepare('CREATE INDEX IF NOT EXISTS chat_geo ON map_chat(status, ts, lat, lng)').run();
  await env.DB.prepare('CREATE TABLE IF NOT EXISTS map_chat_flags (chat_id TEXT NOT NULL, user_id TEXT NOT NULL, ts INTEGER NOT NULL, PRIMARY KEY (chat_id, user_id))').run();
  await env.DB.prepare("CREATE TABLE IF NOT EXISTS map_threads (id TEXT PRIMARY KEY, user_id TEXT NOT NULL, lat REAL NOT NULL, lng REAL NOT NULL, title TEXT NOT NULL, ts INTEGER NOT NULL, last_ts INTEGER NOT NULL, status TEXT NOT NULL DEFAULT 'ok')").run();
  await env.DB.prepare('CREATE INDEX IF NOT EXISTS thr_geo ON map_threads(status, last_ts, lat, lng)').run();
  await env.DB.prepare("CREATE TABLE IF NOT EXISTS map_thread_msgs (id TEXT PRIMARY KEY, thread_id TEXT NOT NULL, user_id TEXT NOT NULL, text TEXT NOT NULL, ts INTEGER NOT NULL, status TEXT NOT NULL DEFAULT 'ok')").run();
  await env.DB.prepare('CREATE INDEX IF NOT EXISTS thm_t ON map_thread_msgs(thread_id, status, ts)').run();
  ready = true;
}
const TKM = 10, UUID = /^[0-9a-f-]{36}$/;
// Topic threads: anyone within 10 km can read and join. Same pseudonyms, scrubbing, rate limits and flagging as the rest.
async function threads(request, env, H, me, path, m) {
  const u = new URL(request.url); let x;
  if (path === '/threads' && m === 'GET') {
    const ids = (u.searchParams.get('ids') || '').split(',').filter(i => UUID.test(i)).slice(0, 30), hot = u.searchParams.get('sort') === 'hot';
    const sel = "SELECT t.id, t.title, t.ts, t.last_ts, t.lat, t.lng, t.user_id, us.pseudonym AS name, us.avatar, (SELECT COUNT(*) FROM map_thread_msgs g WHERE g.thread_id = t.id AND g.status = 'ok') AS n, (SELECT COUNT(*) FROM map_thread_msgs g WHERE g.thread_id = t.id AND g.status = 'ok' AND g.ts > ?1) AS n24, (SELECT text FROM map_thread_msgs g WHERE g.thread_id = t.id AND g.status = 'ok' ORDER BY g.ts DESC LIMIT 1) AS tc FROM map_threads t JOIN map_users us ON us.id = t.user_id WHERE t.status = 'ok' AND us.banned = 0 AND ";
    let rows;
    if (ids.length) rows = (await env.DB.prepare(sel + 't.id IN (' + ids.map(() => '?').join(',') + ')').bind(Date.now() - DAY, ...ids).all()).results || [];
    else {
      const la = +u.searchParams.get('lat'), ln = +u.searchParams.get('lng'); if (!okPoint(la, ln)) return H.fail('bad_area');
      const dla = TKM / 111, dln = TKM / (111 * Math.cos(la * Math.PI / 180));
      rows = ((await env.DB.prepare(sel + 't.last_ts > ?2 AND t.lat BETWEEN ?3 AND ?4 AND t.lng BETWEEN ?5 AND ?6 ORDER BY t.last_ts DESC LIMIT 200').bind(Date.now() - DAY, Date.now() - KEEP, la - dla, la + dla, ln - dln, ln + dln).all()).results || []).filter(r => hav(la, ln, r.lat, r.lng) <= TKM);
    }
    rows = rows.map(r => ({ id: r.id, title: r.title, n: r.n, n24: r.n24, last_ts: r.last_ts, tc: r.tc ? String(r.tc).slice(0, 110) : null, name: r.name, avatar: r.avatar || '', mine: r.user_id === me.id }));
    if (hot) rows.sort((a, b) => b.n24 - a.n24 || b.last_ts - a.last_ts);
    return H.json({ threads: rows.slice(0, 60) });
  }
  if (path === '/threads' && m === 'POST') {
    const b = await H.readJson(request); if (!b || typeof b.title !== 'string' || !okPoint(+b.lat, +b.lng)) return H.fail('invalid');
    const title = scrub(b.title.slice(0, 200)).text.slice(0, 80).trim(); if (title.length < 3) return H.fail('too_short');
    const n = await env.DB.prepare('SELECT COUNT(*) AS n FROM map_threads WHERE user_id = ? AND ts > ?').bind(me.id, Date.now() - HOUR).first(); if (n.n >= 4) return H.fail('rate_limited', 429);
    const id = crypto.randomUUID(), la = Math.round(+b.lat * 100) / 100, ln = Math.round(+b.lng * 100) / 100, now = Date.now();
    await env.DB.prepare('INSERT INTO map_threads (id, user_id, lat, lng, title, ts, last_ts) VALUES (?, ?, ?, ?, ?, ?, ?)').bind(id, me.id, la, ln, title, now, now).run();
    const first = typeof b.text === 'string' ? scrub(b.text.slice(0, 600)).text.slice(0, 280).trim() : '';
    if (first) await env.DB.prepare('INSERT INTO map_thread_msgs (id, thread_id, user_id, text, ts) VALUES (?, ?, ?, ?, ?)').bind(crypto.randomUUID(), id, me.id, first, now).run();
    await env.DB.prepare('DELETE FROM map_threads WHERE last_ts < ?').bind(now - KEEP).run();
    return H.json({ id });
  }
  if ((x = path.match(/^\/threads\/([0-9a-f-]{36})$/)) && m === 'GET') {
    const t = await env.DB.prepare("SELECT t.id, t.title, t.ts, t.lat, t.lng, t.user_id, us.pseudonym AS name FROM map_threads t JOIN map_users us ON us.id = t.user_id WHERE t.id = ? AND t.status = 'ok' AND us.banned = 0").bind(x[1]).first(); if (!t) return H.fail('not_found', 404);
    const after = +u.searchParams.get('after') || 0;
    const rows = (await env.DB.prepare("SELECT g.id, g.user_id, g.text, g.ts, us.pseudonym AS name, us.avatar FROM map_thread_msgs g JOIN map_users us ON us.id = g.user_id WHERE g.thread_id = ?1 AND g.status = 'ok' AND us.banned = 0 AND g.ts > ?2 ORDER BY g.ts DESC LIMIT 200").bind(x[1], after).all()).results || [];
    return H.json({ thread: { id: t.id, title: t.title, ts: t.ts, name: t.name, mine: t.user_id === me.id }, msgs: rows.reverse().map(r => ({ id: r.id, name: r.name, avatar: r.avatar || '', text: r.text, ts: r.ts, mine: r.user_id === me.id })) });
  }
  if ((x = path.match(/^\/threads\/([0-9a-f-]{36})\/msgs$/)) && m === 'POST') {
    const b = await H.readJson(request); if (!b || typeof b.text !== 'string') return H.fail('invalid');
    const t = await env.DB.prepare("SELECT id FROM map_threads WHERE id = ? AND status = 'ok'").bind(x[1]).first(); if (!t) return H.fail('not_found', 404);
    const text = scrub(b.text.slice(0, 600)).text.slice(0, 280).trim(); if (text.length < 1) return H.fail('too_short');
    const last = await env.DB.prepare('SELECT ts FROM map_thread_msgs WHERE user_id = ? ORDER BY ts DESC LIMIT 1').bind(me.id).first(); if (last && Date.now() - last.ts < 3000) return H.fail('rate_limited', 429);
    const k = await env.DB.prepare('SELECT COUNT(*) AS n FROM map_thread_msgs WHERE user_id = ? AND ts > ?').bind(me.id, Date.now() - HOUR).first(); if (k.n >= 40) return H.fail('rate_limited', 429);
    const dup = await env.DB.prepare('SELECT id FROM map_thread_msgs WHERE thread_id = ? AND user_id = ? AND text = ? AND ts > ?').bind(x[1], me.id, text, Date.now() - 30000).first(); if (dup) return H.json({ id: dup.id });
    const id = crypto.randomUUID(), now = Date.now();
    await env.DB.prepare('INSERT INTO map_thread_msgs (id, thread_id, user_id, text, ts) VALUES (?, ?, ?, ?, ?)').bind(id, x[1], me.id, text, now).run();
    await env.DB.prepare('UPDATE map_threads SET last_ts = ? WHERE id = ?').bind(now, x[1]).run();
    return H.json({ id });
  }
  return null;
}
const hav = (a, b, c, d) => { const r = x => x * Math.PI / 180, k = Math.sin(r(c - a) / 2) ** 2 + Math.cos(r(a)) * Math.cos(r(c)) * Math.sin(r(d - b) / 2) ** 2; return 12742 * Math.asin(Math.sqrt(k)); };
const okPoint = (la, ln) => isFinite(la) && isFinite(ln) && la > -35.5 && la < -21.5 && ln > 16 && ln < 33.5;
export async function chatRoutes(request, env, H, me, path, m) {
  let x;
  if (path !== '/chat' && !/^\/chat\/[0-9a-f-]{36}\/flag$/.test(path) && !path.startsWith('/threads')) return null;
  await ensure(env);
  if (path.startsWith('/threads')) return threads(request, env, H, me, path, m);
  if (path === '/chat' && m === 'GET') {
    const u = new URL(request.url), la = +u.searchParams.get('lat'), ln = +u.searchParams.get('lng'); if (!okPoint(la, ln)) return H.fail('bad_area');
    const since = Math.max(Date.now() - KEEP, +u.searchParams.get('after') || 0), dla = KM / 111, dln = KM / (111 * Math.cos(la * Math.PI / 180));
    const rows = (await env.DB.prepare("SELECT c.id, c.user_id, c.lat, c.lng, c.text, c.ts, u.pseudonym AS name, u.avatar FROM map_chat c JOIN map_users u ON u.id = c.user_id WHERE c.status = 'ok' AND u.banned = 0 AND c.ts > ?1 AND c.lat BETWEEN ?2 AND ?3 AND c.lng BETWEEN ?4 AND ?5 ORDER BY c.ts DESC LIMIT 120").bind(since, la - dla, la + dla, ln - dln, ln + dln).all()).results || [];
    const msgs = rows.filter(r => hav(la, ln, r.lat, r.lng) <= KM).slice(0, 80).reverse().map(r => ({ id: r.id, name: r.name, avatar: r.avatar || '', text: r.text, ts: r.ts, mine: r.user_id === me.id }));
    return H.json({ km: KM, msgs });
  }
  if (path === '/chat' && m === 'POST') {
    const b = await H.readJson(request); if (!b || typeof b.text !== 'string' || !okPoint(+b.lat, +b.lng)) return H.fail('invalid');
    const text = scrub(b.text.slice(0, 600)).text.slice(0, 280).trim(); if (text.length < 1) return H.fail('too_short');
    const last = await env.DB.prepare('SELECT ts FROM map_chat WHERE user_id = ? ORDER BY ts DESC LIMIT 1').bind(me.id).first();
    if (last && Date.now() - last.ts < 3000) return H.fail('rate_limited', 429);
    const n = await env.DB.prepare('SELECT COUNT(*) AS n FROM map_chat WHERE user_id = ? AND ts > ?').bind(me.id, Date.now() - HOUR).first();
    if (n.n >= 40) return H.fail('rate_limited', 429);
    const id = crypto.randomUUID(), la = Math.round(+b.lat * 100) / 100, ln = Math.round(+b.lng * 100) / 100; // ~1 km, so a message never gives away a house
    await env.DB.prepare('INSERT INTO map_chat (id, user_id, lat, lng, text, ts) VALUES (?, ?, ?, ?, ?, ?)').bind(id, me.id, la, ln, text, Date.now()).run();
    await env.DB.prepare('DELETE FROM map_chat WHERE ts < ?').bind(Date.now() - KEEP).run();
    return H.json({ id });
  }
  if ((x = path.match(/^\/chat\/([0-9a-f-]{36})\/flag$/)) && m === 'POST') {
    const c = (await env.DB.prepare('SELECT user_id FROM map_chat WHERE id = ?').bind(x[1]).first()) || (await env.DB.prepare('SELECT user_id FROM map_thread_msgs WHERE id = ?').bind(x[1]).first()); if (!c || c.user_id === me.id) return H.json({ ok: true });
    await env.DB.prepare('INSERT OR IGNORE INTO map_chat_flags (chat_id, user_id, ts) VALUES (?, ?, ?)').bind(x[1], me.id, Date.now()).run();
    const f = await env.DB.prepare('SELECT COUNT(*) AS n FROM map_chat_flags WHERE chat_id = ?').bind(x[1]).first();
    if (f.n >= 3) { await env.DB.prepare("UPDATE map_chat SET status = 'hidden' WHERE id = ?").bind(x[1]).run(); await env.DB.prepare("UPDATE map_thread_msgs SET status = 'hidden' WHERE id = ?").bind(x[1]).run(); }
    return H.json({ ok: true });
  }
  return null;
}
export async function chatAdmin(env, sub, method, H) {
  if (!sub.startsWith('/chat')) return null;
  await ensure(env); let x;
  if (sub === '/chat' && method === 'GET') {
    const rows = (await env.DB.prepare("SELECT c.id, c.user_id, c.text, c.ts, c.status, (SELECT COUNT(*) FROM map_chat_flags f WHERE f.chat_id = c.id) AS flags FROM map_chat c WHERE c.status = 'hidden' OR EXISTS (SELECT 1 FROM map_chat_flags f WHERE f.chat_id = c.id) ORDER BY c.ts DESC LIMIT 100").all()).results || [];
    return H.json({ messages: rows });
  }
  if ((x = sub.match(/^\/chat\/([0-9a-f-]{36})$/)) && method === 'DELETE') { await env.DB.prepare("UPDATE map_chat SET status = 'removed' WHERE id = ?").bind(x[1]).run(); return H.json({ ok: true }); }
  return null;
}
