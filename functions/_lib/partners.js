// Partner forwarding: registered security companies / community groups get a signed webhook for matching
// incident reports in their area. Reports are anonymous; the payload never holds who reported it.
const CATS = ['crime', 'accident', 'hazard', 'emergency'];
async function ensure(env) {
  await env.DB.prepare('CREATE TABLE IF NOT EXISTS map_partners (id TEXT PRIMARY KEY, name TEXT NOT NULL, url TEXT NOT NULL, secret TEXT NOT NULL, cats TEXT NOT NULL, lat REAL NOT NULL, lng REAL NOT NULL, km REAL NOT NULL, active INTEGER NOT NULL DEFAULT 1, created_at INTEGER NOT NULL, sent INTEGER NOT NULL DEFAULT 0, last_status TEXT)').run();
}
const hex = buf => [...new Uint8Array(buf)].map(b => b.toString(16).padStart(2, '0')).join('');
async function sign(secret, body) {
  const k = await crypto.subtle.importKey('raw', new TextEncoder().encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  return hex(await crypto.subtle.sign('HMAC', k, new TextEncoder().encode(body)));
}
const km = (a, b, c, d) => { const r = Math.PI / 180, x = (d - b) * r * Math.cos((a + c) / 2 * r), y = (c - a) * r; return Math.hypot(x, y) * 6371; };
// group of a pin category, matching the app's legend
const GROUP = c => /crime|riot|unrest|robb|theft|hijack|break|assault|suspicious|vandal|gbv/i.test(c) ? 'crime' : /accident|crash|traffic|collision|roadblock|stoning|blockade|breakdown|stalled/i.test(c) ? 'accident' : /fire|outage|lights_out|power|blackout/i.test(c) ? 'emergency' : 'hazard';

export async function forwardPin(env, pin) {
  try { await ensure(env); } catch (_) { return; }
  const { results } = await env.DB.prepare('SELECT * FROM map_partners WHERE active = 1').all(), g = GROUP(pin.category);
  const body = JSON.stringify({ event: 'incident', id: pin.id, category: pin.category, group: g, lat: +pin.lat.toFixed(4), lng: +pin.lng.toFixed(4), reported_at: pin.created_at, source: 'siza', note: 'Anonymous community report, not verified.' });
  await Promise.all((results || []).filter(p => JSON.parse(p.cats || '[]').includes(g) && km(pin.lat, pin.lng, p.lat, p.lng) <= p.km).map(async p => {
    let st = 'error';
    try {
      const r = await fetch(p.url, { method: 'POST', body, headers: { 'content-type': 'application/json', 'x-spotta-signature': 'sha256=' + await sign(p.secret, body), 'user-agent': 'SpottaApp/1.0' }, signal: AbortSignal.timeout ? AbortSignal.timeout(6000) : undefined });
      st = String(r.status);
    } catch (_) {}
    try { await env.DB.prepare('UPDATE map_partners SET sent = sent + 1, last_status = ? WHERE id = ?').bind(st, p.id).run(); } catch (_) {}
  }));
}

export async function partnerAdmin(request, env, sub, method, H) {
  if (!sub.startsWith('/partners')) return null;
  await ensure(env); let x;
  if (sub === '/partners' && method === 'GET') {
    const { results } = await env.DB.prepare('SELECT id, name, url, cats, lat, lng, km, active, created_at, sent, last_status FROM map_partners ORDER BY created_at DESC').all();
    return H.json({ partners: results });
  }
  if (sub === '/partners' && method === 'POST') {
    const b = await request.json().catch(() => null) || {}, lat = +b.lat, lng = +b.lng, kmv = +b.km, name = String(b.name || '').trim().slice(0, 80), url = String(b.url || '').trim();
    const cats = (Array.isArray(b.cats) ? b.cats : []).filter(c => CATS.includes(c));
    if (!name || !/^https:\/\/[^\s]+$/.test(url) || isNaN(lat) || isNaN(lng) || !(kmv > 0 && kmv <= 100) || !cats.length) return H.fail('invalid');
    const id = crypto.randomUUID(), secret = hex(crypto.getRandomValues(new Uint8Array(24)));
    await env.DB.prepare('INSERT INTO map_partners (id, name, url, secret, cats, lat, lng, km, active, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 1, ?)').bind(id, name, url, secret, JSON.stringify(cats), lat, lng, kmv, Date.now()).run();
    return H.json({ id, secret }); // the secret is shown once, to give to the partner for checking signatures
  }
  if ((x = sub.match(/^\/partners\/([0-9a-f-]{36})$/))) {
    if (method === 'DELETE') { await env.DB.prepare('DELETE FROM map_partners WHERE id = ?').bind(x[1]).run(); return H.json({ ok: true }); }
    if (method === 'POST') { const b = await request.json().catch(() => null) || {}; await env.DB.prepare('UPDATE map_partners SET active = ? WHERE id = ?').bind(b.active ? 1 : 0, x[1]).run(); return H.json({ ok: true }); }
  }
  return H.fail('not_found', 404);
}
