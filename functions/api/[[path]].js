// Mpimpa API (build 002): Cloudflare Pages Functions + D1 + R2.
import { handleMap, handleMapAdmin } from '../_lib/map.js';
// Privacy rule: this code never reads or stores the caller's IP, headers fingerprint or location.

const CATS = ['drugs','trafficking','fake_docs','corrupt_police','corrupt_govt','building_hijack','violent_crime','gbv_sexual','child_protection','cover_up','illegal_trading','other'];
const STATUSES = ['new','screening','needs_info','referred','closed','rejected'];
const MAX_PHOTO = 3 * 1024 * 1024;
const A32 = 'ABCDEFGHJKMNPQRSTUVWXYZ023456789';
const SESSION_MS = 8 * 3600 * 1000;
const enc = new TextEncoder();

const HDRS = {
  'content-type': 'application/json; charset=utf-8',
  'cache-control': 'no-store',
  'x-content-type-options': 'nosniff',
  'referrer-policy': 'no-referrer'
};
const json = (o, status = 200, extra = {}) => new Response(JSON.stringify(o), { status, headers: { ...HDRS, ...extra } });
const fail = (code, status = 400) => json({ error: code }, status);

/* ---------- small helpers ---------- */
const hex = buf => [...new Uint8Array(buf)].map(b => b.toString(16).padStart(2, '0')).join('');
const b64u = buf => btoa(String.fromCharCode(...new Uint8Array(buf))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const unb64u = s => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0));
const clip = (s, n) => { s = (s || '').trim(); return s ? s.slice(0, n) : null; };
const nowMin = () => new Date(Math.floor(Date.now() / 60000) * 60000).toISOString(); // minute precision on purpose
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

function timingEq(a, b) {
  const x = enc.encode(String(a)), y = enc.encode(String(b));
  let d = x.length ^ y.length;
  for (let i = 0; i < Math.max(x.length, y.length); i++) d |= (x[i] || 0) ^ (y[i] || 0);
  return d === 0;
}
async function hmacKey(secret) {
  return crypto.subtle.importKey('raw', enc.encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
}
async function hmac(secret, data) {
  return crypto.subtle.sign('HMAC', await hmacKey(secret), enc.encode(data));
}
async function pbkdf2(pw, saltB64) {
  const k = await crypto.subtle.importKey('raw', enc.encode(pw), 'PBKDF2', false, ['deriveBits']);
  return b64u(await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: unb64u(saltB64), iterations: 100000 }, k, 256));
}
function newCode() {
  const b = crypto.getRandomValues(new Uint8Array(12));
  let c = '';
  for (const x of b) c += A32[x & 31];
  return 'MP-' + c.slice(0, 4) + '-' + c.slice(4, 8) + '-' + c.slice(8, 12);
}
async function codeHash(env, code) {
  const canon = String(code || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
  return hex(await hmac(env.CODE_PEPPER, canon));
}
async function readJson(request, max = 20000) {
  try {
    const t = await request.text();
    if (t.length > max) return null;
    const o = JSON.parse(t);
    return o && typeof o === 'object' ? o : null;
  } catch (_) { return null; }
}

const H = { json, fail, readJson, hmac, hex, timingEq };

/* ---------- public: submit a tip (multipart: fields + up to 3 jpeg photos) ---------- */
async function submitTip(request, env) {
  if (Number(request.headers.get('content-length') || 0) > 12 * 1024 * 1024) return fail('too_large', 413);
  let fd;
  try { fd = await request.formData(); } catch (_) { return fail('bad_request'); }
  const g = k => { const v = fd.get(k); return typeof v === 'string' ? v : ''; };

  const category = g('category'), description = g('description'), tsRaw = g('ts'), nonce = g('nonce');
  if (!CATS.includes(category)) return fail('invalid_category');
  if (description.length < 20 || description.length > 4000) return fail('invalid_description');
  if (!/^\d{10,16}$/.test(tsRaw) || Math.abs(Date.now() - Number(tsRaw)) > 7200000) return fail('invalid_time');
  if (!nonce || nonce.length > 32) return fail('invalid_pow');

  // proof of work: sha256(description:ts:nonce) must start with 14 zero bits
  const h = new Uint8Array(await crypto.subtle.digest('SHA-256', enc.encode(description + ':' + tsRaw + ':' + nonce)));
  if (h[0] !== 0 || (h[1] & 252) !== 0) return fail('invalid_pow');

  // replay guard: a solved puzzle works once (stores only a hash, never linked to the tip)
  await env.DB.prepare('DELETE FROM used_pow WHERE ts < ?').bind(Date.now() - 3 * 3600 * 1000).run();
  try {
    await env.DB.prepare('INSERT INTO used_pow (hash, ts) VALUES (?, ?)').bind(hex(h), Date.now()).run();
  } catch (_) { return fail('replay', 409); }

  const files = fd.getAll('photos').filter(f => f && typeof f === 'object' && typeof f.arrayBuffer === 'function');
  if (files.length > 3) return fail('too_many_files');
  const blobs = [];
  for (const f of files) {
    if (f.size < 4 || f.size > MAX_PHOTO) return fail('invalid_file');
    const buf = new Uint8Array(await f.arrayBuffer());
    if (!(buf[0] === 0xFF && buf[1] === 0xD8 && buf[2] === 0xFF)) return fail('invalid_file');
    blobs.push(buf);
  }

  const keys = [];
  try {
    for (const buf of blobs) {
      const key = crypto.randomUUID() + '.jpg';
      await env.EVIDENCE.put(key, buf, { httpMetadata: { contentType: 'image/jpeg' } });
      keys.push(key);
    }
    const code = newCode();
    const ts = nowMin();
    const tipId = crypto.randomUUID();
    await env.DB.prepare(
      'INSERT INTO tips (id, code_hash, category, description, area, address, when_text, language, evidence, source, status, created_at, updated_at) ' +
      "VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'app', 'new', ?, ?)"
    ).bind(tipId, await codeHash(env, code), category, description,
      clip(g('area'), 200), clip(g('address'), 300), clip(g('when'), 200), g('lang').slice(0, 5),
      JSON.stringify(keys), ts, ts).run();
    return json({ code, ref: refOf(tipId) });
  } catch (e) {
    for (const k of keys) { try { await env.EVIDENCE.delete(k); } catch (_) {} }
    return fail('server_error', 500);
  }
}

/* ---------- public: check a tip and talk to the screener ---------- */
async function removeTips(env, tips) {
  for (const t of tips) {
    let keys = [];
    try { keys = JSON.parse(t.evidence || '[]'); } catch (_) {}
    for (const k of keys) { try { await env.EVIDENCE.delete(k); } catch (_) {} }
    await env.DB.batch([
      env.DB.prepare('DELETE FROM tip_messages WHERE tip_id = ?').bind(t.id),
      env.DB.prepare('DELETE FROM tips WHERE id = ?').bind(t.id)
    ]);
  }
}
// reporter deletes their own tip (and photos) with their private code
async function deleteTip(request, env) {
  const b = await readJson(request);
  if (!b || typeof b.code !== 'string') return fail('bad_request');
  const t = await env.DB.prepare('SELECT id, evidence FROM tips WHERE code_hash = ?').bind(await codeHash(env, b.code)).first();
  if (!t) return fail('not_found', 404);
  await removeTips(env, [t]);
  return json({ ok: true });
}
// retention: closed/rejected tips after 12 months, map pins 30 days after they expire
async function purge(env) {
  const tipCut = new Date(Date.now() - 365 * 864e5).toISOString();
  const { results } = await env.DB.prepare("SELECT id, evidence FROM tips WHERE status IN ('closed','rejected') AND updated_at < ? LIMIT 500").bind(tipCut).all();
  await removeTips(env, results);
  const pinCut = Date.now() - 30 * 864e5;
  const n = await env.DB.prepare('SELECT COUNT(*) AS n FROM map_pins WHERE expires_at < ?').bind(pinCut).first();
  await env.DB.batch([
    env.DB.prepare('DELETE FROM map_votes WHERE pin_id IN (SELECT id FROM map_pins WHERE expires_at < ?)').bind(pinCut),
    env.DB.prepare('DELETE FROM map_flags WHERE pin_id IN (SELECT id FROM map_pins WHERE expires_at < ?)').bind(pinCut),
    env.DB.prepare('DELETE FROM map_pins WHERE expires_at < ?').bind(pinCut)
  ]);
  return { tips: results.length, pins: n ? n.n : 0 };
}
const refOf = id => 'INC-' + id.replace(/-/g, '').slice(0, 6).toUpperCase();
async function findByCode(env, code) {
  return env.DB.prepare('SELECT id, status, public_reply, updated_at FROM tips WHERE code_hash = ?').bind(await codeHash(env, code)).first();
}
async function checkTip(request, env) {
  const b = await readJson(request);
  if (!b || typeof b.code !== 'string') return fail('bad_request');
  const t = await findByCode(env, b.code);
  if (!t) return fail('not_found', 404);
  const { results } = await env.DB.prepare('SELECT from_reporter, body, created_at FROM tip_messages WHERE tip_id = ? ORDER BY id').bind(t.id).all();
  return json({
    ref: refOf(t.id), status: t.status, reply: t.public_reply, updated_at: t.updated_at,
    messages: results.map(m => ({ from_reporter: !!m.from_reporter, body: m.body, at: m.created_at }))
  });
}
async function reporterMessage(request, env) {
  const b = await readJson(request);
  if (!b || typeof b.code !== 'string' || typeof b.body !== 'string') return fail('bad_request');
  const body = b.body.trim();
  if (!body || body.length > 2000) return fail('invalid_body');
  const t = await findByCode(env, b.code);
  if (!t) return fail('not_found', 404);
  const ts = nowMin();
  await env.DB.batch([
    env.DB.prepare('INSERT INTO tip_messages (tip_id, from_reporter, body, created_at) VALUES (?, 1, ?, ?)').bind(t.id, body, ts),
    env.DB.prepare("UPDATE tips SET updated_at = ?, status = CASE WHEN status = 'needs_info' THEN 'screening' ELSE status END WHERE id = ?").bind(ts, t.id)
  ]);
  return json({ ok: true });
}

/* ---------- screener sessions ---------- */
async function makeSession(env, user) {
  const body = b64u(enc.encode(JSON.stringify({ u: user.id, e: Date.now() + SESSION_MS })));
  return body + '.' + b64u(await hmac(env.SESSION_SECRET, body));
}
async function readSession(request, env) {
  const m = /(?:^|;\s*)mp_s=([^;]+)/.exec(request.headers.get('cookie') || '');
  if (!m) return null;
  const [body, sig] = m[1].split('.');
  if (!body || !sig) return null;
  if (!timingEq(sig, b64u(await hmac(env.SESSION_SECRET, body)))) return null;
  let p;
  try { p = JSON.parse(new TextDecoder().decode(unb64u(body))); } catch (_) { return null; }
  if (!p || p.e < Date.now()) return null;
  // re-check the account every time so removed screeners lose access immediately
  const u = await env.DB.prepare('SELECT id, email, role FROM screeners WHERE id = ?').bind(p.u).first();
  return u || null;
}
const cookie = (v, age) => 'mp_s=' + v + '; Path=/; HttpOnly; Secure; SameSite=Strict; Max-Age=' + age;
const validEmail = e => typeof e === 'string' && e.length <= 200 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e);

async function createScreener(env, email, password, role) {
  const salt = b64u(crypto.getRandomValues(new Uint8Array(16)));
  const id = crypto.randomUUID();
  await env.DB.prepare('INSERT INTO screeners (id, email, pw_hash, salt, role) VALUES (?, ?, ?, ?, ?)')
    .bind(id, email.toLowerCase(), await pbkdf2(password, salt), salt, role).run();
  return id;
}
async function login(request, env) {
  const b = await readJson(request);
  if (!b || !validEmail(b.email) || typeof b.password !== 'string') return fail('bad_request');
  const u = await env.DB.prepare('SELECT * FROM screeners WHERE email = ?').bind(b.email.toLowerCase()).first();
  const salt = u ? u.salt : b64u(new Uint8Array(16));
  const hash = await pbkdf2(b.password, salt); // always hash, so timing doesn't reveal if the email exists
  if (u && u.locked_until > Date.now()) return fail('locked', 429);
  if (!u || !timingEq(hash, u.pw_hash)) {
    if (u) {
      const failed = u.failed + 1;
      await env.DB.prepare('UPDATE screeners SET failed = ?, locked_until = ? WHERE id = ?')
        .bind(failed >= 5 ? 0 : failed, failed >= 5 ? Date.now() + 15 * 60000 : 0, u.id).run();
    }
    return fail('invalid_login', 401);
  }
  await env.DB.prepare('UPDATE screeners SET failed = 0, locked_until = 0 WHERE id = ?').bind(u.id).run();
  return json({ email: u.email, role: u.role }, 200, { 'set-cookie': cookie(await makeSession(env, u), SESSION_MS / 1000) });
}
async function setup(request, env) {
  const b = await readJson(request);
  if (!env.SETUP_TOKEN || !b || typeof b.token !== 'string' || !timingEq(b.token, env.SETUP_TOKEN)) return fail('forbidden', 403);
  if (!validEmail(b.email) || typeof b.password !== 'string' || b.password.length < 12) return fail('weak_password');
  const n = await env.DB.prepare('SELECT COUNT(*) AS n FROM screeners').first();
  if (n.n > 0) return fail('already_set_up', 409);
  await createScreener(env, b.email, b.password, 'admin');
  return json({ ok: true });
}

/* ---------- screener endpoints ---------- */
async function admin(request, env, sub, method) {
  if (method !== 'GET' && request.headers.get('x-mp') !== '1') return fail('forbidden', 403);
  if (sub === '/login' && method === 'POST') return login(request, env);
  if (sub === '/setup' && method === 'POST') return setup(request, env);

  const me = await readSession(request, env);
  if (!me) return fail('unauthorised', 401);
  const url = new URL(request.url);
  let m;

  if (sub === '/logout' && method === 'POST') return json({ ok: true }, 200, { 'set-cookie': cookie('', 0) });
  if (sub === '/me' && method === 'GET') return json({ email: me.email, role: me.role });
  if (sub.startsWith('/map/')) return handleMapAdmin(request, env, sub.slice(4), method, H);

  if (sub === '/tips' && method === 'GET') {
    const f = url.searchParams.get('status') || 'open';
    let where = '', args = [];
    if (f === 'open') { where = "WHERE status IN ('new','screening','needs_info')"; }
    else if (STATUSES.includes(f)) { where = 'WHERE status = ?'; args = [f]; }
    const { results } = await env.DB.prepare(
      'SELECT id, category, status, area, created_at, source, updated_at FROM tips ' + where + ' ORDER BY created_at DESC LIMIT 300'
    ).bind(...args).all();
    return json({ tips: results });
  }
  if (sub === '/tips' && method === 'POST') {
    const b = await readJson(request, 20000);
    if (!b || !CATS.includes(b.category) || typeof b.description !== 'string' || b.description.trim().length < 20 || b.description.length > 4000) return fail('invalid');
    const code = newCode();
    const ts = nowMin();
    await env.DB.prepare(
      'INSERT INTO tips (id, code_hash, category, description, area, address, when_text, language, evidence, source, status, created_at, updated_at) ' +
      "VALUES (?, ?, ?, ?, ?, ?, ?, 'en', '[]', 'helpline', 'screening', ?, ?)"
    ).bind(crypto.randomUUID(), await codeHash(env, code), b.category, b.description.trim(),
      clip(b.area, 200), clip(b.address, 300), clip(b.when, 200), ts, ts).run();
    return json({ code });
  }
  if ((m = sub.match(/^\/tips\/([0-9a-f-]{36})$/)) && UUID.test(m[1])) {
    if (method === 'GET') {
      const t = await env.DB.prepare('SELECT * FROM tips WHERE id = ?').bind(m[1]).first();
      if (!t) return fail('not_found', 404);
      const { results } = await env.DB.prepare('SELECT id, from_reporter, body, created_at FROM tip_messages WHERE tip_id = ? ORDER BY id').bind(m[1]).all();
      t.evidence = JSON.parse(t.evidence || '[]');
      delete t.code_hash;
      return json({ tip: t, messages: results.map(x => ({ ...x, from_reporter: !!x.from_reporter })) });
    }
    if (method === 'PATCH') {
      const b = await readJson(request);
      if (!b || !STATUSES.includes(b.status)) return fail('invalid');
      await env.DB.prepare('UPDATE tips SET status = ?, referred_to = ?, screener_notes = ?, public_reply = ?, updated_at = ? WHERE id = ?')
        .bind(b.status, clip(b.referred_to, 200), clip(b.screener_notes, 4000), clip(b.public_reply, 2000), nowMin(), m[1]).run();
      return json({ ok: true });
    }
  }
  if ((m = sub.match(/^\/tips\/([0-9a-f-]{36})\/messages$/)) && method === 'POST' && UUID.test(m[1])) {
    const b = await readJson(request);
    const body = b && typeof b.body === 'string' ? b.body.trim() : '';
    if (!body || body.length > 2000) return fail('invalid_body');
    const ts = nowMin();
    const stmts = [env.DB.prepare('INSERT INTO tip_messages (tip_id, from_reporter, body, created_at) VALUES (?, 0, ?, ?)').bind(m[1], body, ts)];
    stmts.push(b.needs_info
      ? env.DB.prepare("UPDATE tips SET status = 'needs_info', updated_at = ? WHERE id = ?").bind(ts, m[1])
      : env.DB.prepare('UPDATE tips SET updated_at = ? WHERE id = ?').bind(ts, m[1]));
    await env.DB.batch(stmts);
    return json({ ok: true });
  }
  if ((m = sub.match(/^\/evidence\/([0-9a-f-]{36}\.jpg)$/)) && method === 'GET') {
    const o = await env.EVIDENCE.get(m[1]);
    if (!o) return fail('not_found', 404);
    return new Response(o.body, { headers: { 'content-type': 'image/jpeg', 'cache-control': 'private, no-store', 'x-content-type-options': 'nosniff', 'content-disposition': 'inline' } });
  }

  if (sub === '/purge' && method === 'POST') {
    if (me.role !== 'admin') return fail('forbidden', 403);
    return json(await purge(env));
  }

  if (sub === '/screeners') {
    if (me.role !== 'admin') return fail('forbidden', 403);
    if (method === 'GET') {
      const { results } = await env.DB.prepare('SELECT id, email, role FROM screeners ORDER BY email').all();
      return json({ screeners: results });
    }
    if (method === 'POST') {
      const b = await readJson(request);
      if (!b || !validEmail(b.email) || typeof b.password !== 'string' || b.password.length < 12 || !['screener', 'admin'].includes(b.role)) return fail('invalid');
      try { await createScreener(env, b.email, b.password, b.role); } catch (_) { return fail('exists', 409); }
      return json({ ok: true });
    }
  }
  return fail('not_found', 404);
}

/* ---------- map tiles (proxied: the tile provider never sees the user's IP, address or referrer) ---------- */
// TILE_URL (optional secret) = provider template with {z} {x} {y}, key included, e.g. an AfriGIS or MapTiler URL.
const OSM = 'https://tile.openstreetmap.org/{z}/{x}/{y}.png';
const tx2lng = (x, z) => x / 2 ** z * 360 - 180;
const ty2lat = (y, z) => Math.atan(Math.sinh(Math.PI * (1 - 2 * y / 2 ** z))) * 180 / Math.PI;
const SAT = 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}';
const TOPO = 'https://a.tile.opentopomap.org/{z}/{x}/{y}.png';
async function tile(request, env, layer, z, x, y) {
  if (!(z >= 3 && z <= 19) || !(x >= 0 && y >= 0 && x < 2 ** z && y < 2 ** z)) return new Response('bad tile', { status: 400 });
  // only serve tiles that touch South Africa (with margin), so this cannot be used as a free world proxy
  const w = tx2lng(x, z), e = tx2lng(x + 1, z), n = ty2lat(y, z), sth = ty2lat(y + 1, z);
  if (e < 15.5 || w > 34 || n < -36 || sth > -21) return new Response('out of area', { status: 404 });
  const tpl = layer === 'sat' ? (env.SAT_URL || SAT) : layer === 'topo' ? (env.TOPO_URL || TOPO) : (env.TILE_URL || OSM);
  const url = tpl.replace('{z}', z).replace('{x}', x).replace('{y}', y).replace('{s}', 'a');
  let r;
  try { r = await fetch(url, {
    headers: { 'user-agent': 'Mpimpa/0.8 (+https://mpimpa.pages.dev)', 'referer': 'https://mpimpa.pages.dev/' },
    cf: { cacheEverything: true, cacheTtl: 86400 }
  }); } catch (e) { r = null; }
  if (!r || !r.ok) return new Response('tile unavailable', { status: 502, headers: { 'cache-control': 'no-store' } });
  return new Response(r.body, { headers: {
    'content-type': r.headers.get('content-type') || 'image/png',
    'cache-control': 'public, max-age=86400', 'x-content-type-options': 'nosniff', 'referrer-policy': 'no-referrer'
  } });
}

/* ---------- router ---------- */
export async function onRequest({ request, env, params }) {
  try {
    const tm = (params.path || []).join('/').match(/^tiles\/(?:(sat|topo)\/)?(\d+)\/(\d+)\/(\d+)(?:\.png)?$/);
    if (tm && request.method === 'GET') return await tile(request, env, tm[1] || 'street', +tm[2], +tm[3], +tm[4]);
    if (!env.DB || !env.EVIDENCE || !env.SESSION_SECRET || !env.CODE_PEPPER) return fail('misconfigured', 500);
    const path = '/' + (params.path || []).join('/');
    const m = request.method;
    if (path === '/tips' && m === 'POST') return await submitTip(request, env);
    if (path === '/check' && m === 'POST') return await checkTip(request, env);
    if (path === '/message' && m === 'POST') return await reporterMessage(request, env);
    if (path === '/delete' && m === 'POST') return await deleteTip(request, env);
    if (path.startsWith('/map/')) return await handleMap(request, env, path.slice(4), H);
    if (path.startsWith('/admin/')) return await admin(request, env, path.slice(6), m);
    return fail('not_found', 404);
  } catch (e) {
    console.error('api_error', e && e.name);
    return fail('server_error', 500);
  }
}
