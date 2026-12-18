// Sponsored area announcements: a verified local business can run one clearly labelled notice in the Chat of its area.
// One at a time per area. Never inside a safety alert. No tracking: the app only reads the notice, nothing about the reader is sent or stored.
let ready = false;
async function ensure(env) {
  if (ready) return;
  await env.DB.prepare("CREATE TABLE IF NOT EXISTS map_sponsors (id TEXT PRIMARY KEY, business TEXT NOT NULL, text TEXT NOT NULL, url TEXT, lat REAL NOT NULL, lng REAL NOT NULL, km REAL NOT NULL, starts INTEGER NOT NULL, ends INTEGER NOT NULL, active INTEGER NOT NULL DEFAULT 1)").run();
  ready = true;
}
const km = (a, b, c, d) => { const r = Math.PI / 180, x = (d - b) * r * Math.cos((a + c) / 2 * r), y = (c - a) * r; return Math.hypot(x, y) * 6371; };
const okPoint = (la, ln) => isFinite(la) && isFinite(ln) && la > -35.5 && la < -21.5 && ln > 16 && ln < 33.5;
export async function sponsorRoutes(request, env, H, path, m) {
  if (path !== '/sponsor' || m !== 'GET') return null;
  await ensure(env);
  const u = new URL(request.url), la = +u.searchParams.get('lat'), ln = +u.searchParams.get('lng'); if (!okPoint(la, ln)) return H.fail('bad_area');
  const now = Date.now(), rows = (await env.DB.prepare('SELECT id, business, text, url, lat, lng, km FROM map_sponsors WHERE active = 1 AND starts <= ?1 AND ends > ?1').bind(now).all()).results || [];
  const hit = rows.filter(r => km(la, ln, r.lat, r.lng) <= r.km).sort((a, b) => km(la, ln, a.lat, a.lng) - km(la, ln, b.lat, b.lng))[0];
  return H.json({ sponsor: hit ? { id: hit.id, business: hit.business, text: hit.text, url: hit.url || null } : null }, 200, { 'cache-control': 'public, max-age=300' });
}
export async function sponsorAdmin(request, env, sub, method, H) {
  if (!sub.startsWith('/sponsors')) return null;
  await ensure(env); let x;
  if (sub === '/sponsors' && method === 'GET') return H.json({ sponsors: ((await env.DB.prepare('SELECT * FROM map_sponsors ORDER BY ends DESC LIMIT 100').all()).results || []).map(r => ({ ...r, live: !!r.active && r.starts <= Date.now() && r.ends > Date.now() })) });
  if (sub === '/sponsors' && method === 'POST') {
    let b; try { b = await request.json(); } catch (_) { return H.fail('invalid'); }
    const la = +b.lat, ln = +b.lng, k = Math.min(25, Math.max(1, +b.km || 5)), days = Math.min(90, Math.max(1, +b.days || 7));
    const business = String(b.business || '').trim().slice(0, 60), text = String(b.text || '').trim().slice(0, 160), url = String(b.url || '').trim();
    if (!business || !text || !okPoint(la, ln)) return H.fail('invalid');
    if (url && !/^https:\/\/[^\s]+$/.test(url)) return H.fail('invalid');
    const now = Date.now(), live = (await env.DB.prepare('SELECT lat, lng, km FROM map_sponsors WHERE active = 1 AND ends > ?').bind(now).all()).results || [];
    if (live.some(r => km(la, ln, r.lat, r.lng) < r.km + k)) return H.fail('area_taken', 409);
    const id = crypto.randomUUID();
    await env.DB.prepare('INSERT INTO map_sponsors (id, business, text, url, lat, lng, km, starts, ends, active) VALUES (?,?,?,?,?,?,?,?,?,1)').bind(id, business, text, url || null, la, ln, k, now, now + days * 86400000).run();
    return H.json({ ok: true, id });
  }
  if ((x = sub.match(/^\/sponsors\/([0-9a-f-]{36})$/)) && method === 'DELETE') { await env.DB.prepare('UPDATE map_sponsors SET active = 0 WHERE id = ?').bind(x[1]).run(); return H.json({ ok: true }); }
  return null;
}
