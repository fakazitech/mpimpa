// Neighbourhood chat: a message is seen by people within 5 km of where it was posted. Pseudonymous, scrubbed, rate limited, community flagged.
import { scrub } from './text.js';
const KM = 5, DAY = 86400000, KEEP = 7 * DAY, HOUR = 3600000;
let ready = false;
async function ensure(env) {
  if (ready) return;
  await env.DB.prepare("CREATE TABLE IF NOT EXISTS map_chat (id TEXT PRIMARY KEY, user_id TEXT NOT NULL, lat REAL NOT NULL, lng REAL NOT NULL, text TEXT NOT NULL, ts INTEGER NOT NULL, status TEXT NOT NULL DEFAULT 'ok')").run();
  await env.DB.prepare('CREATE INDEX IF NOT EXISTS chat_geo ON map_chat(status, ts, lat, lng)').run();
  await env.DB.prepare('CREATE TABLE IF NOT EXISTS map_chat_flags (chat_id TEXT NOT NULL, user_id TEXT NOT NULL, ts INTEGER NOT NULL, PRIMARY KEY (chat_id, user_id))').run();
  ready = true;
}
const hav = (a, b, c, d) => { const r = x => x * Math.PI / 180, k = Math.sin(r(c - a) / 2) ** 2 + Math.cos(r(a)) * Math.cos(r(c)) * Math.sin(r(d - b) / 2) ** 2; return 12742 * Math.asin(Math.sqrt(k)); };
const okPoint = (la, ln) => isFinite(la) && isFinite(ln) && la > -35.5 && la < -21.5 && ln > 16 && ln < 33.5;
export async function chatRoutes(request, env, H, me, path, m) {
  let x;
  if (path !== '/chat' && !/^\/chat\/[0-9a-f-]{36}\/flag$/.test(path)) return null;
  await ensure(env);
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
    const c = await env.DB.prepare('SELECT user_id FROM map_chat WHERE id = ?').bind(x[1]).first(); if (!c || c.user_id === me.id) return H.json({ ok: true });
    await env.DB.prepare('INSERT OR IGNORE INTO map_chat_flags (chat_id, user_id, ts) VALUES (?, ?, ?)').bind(x[1], me.id, Date.now()).run();
    const f = await env.DB.prepare('SELECT COUNT(*) AS n FROM map_chat_flags WHERE chat_id = ?').bind(x[1]).first();
    if (f.n >= 3) await env.DB.prepare("UPDATE map_chat SET status = 'hidden' WHERE id = ?").bind(x[1]).run();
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
