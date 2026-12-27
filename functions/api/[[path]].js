// Spottaz API (build 002): Cloudflare Pages Functions + D1 + R2.
import { handleMap, handleMapAdmin } from '../_lib/map.js';
import { logAct, safeDetail, opsRoutes, purgeLog } from '../_lib/ops.js';
// Privacy rule: this code never reads or stores the caller's IP, headers fingerprint or location.

const CATS = ['drugs','trafficking','fake_docs','corrupt_police','corrupt_govt','building_hijack','extortion','land_grab','violent_crime','gbv_sexual','child_protection','cover_up','illegal_trading','other'];
/* Specific report types (conduct only). Stored with the tip so screeners can route it to the right official line. */
const SUBS = {
  drugs: ['dealer','near_school','lab','protected'],
  trafficking: ['sham_marriage','forced_labour','sexual','fake_recruiter'],
  fake_docs: ['forged_id','home_affairs_selling','licence_selling','vehicle_papers'],
  corrupt_police: ['protects_dealers','bribe','refuses_case','criminal_links'],
  corrupt_govt: ['home_affairs_official','municipal_official','licensing_official','tender_fraud'],
  building_hijack: ['hijack','illegal_eviction','rent_collected'],
  extortion: ['protection','site_shutdown','threats_money'],
  land_grab: ['illegal_occupation','fake_sale','intimidation'],
  violent_crime: ['carjacking','robbery','cash_in_transit'],
  gbv_sexual: ['gbv','sexual_offence'],
  child_protection: ['abuse','school_staff','harassing_learners','case_settled'],
  cover_up: ['family_meeting','officer_discussion','witness_intimidated','adults_silent'],
  illegal_trading: ['counterfeit','expired_goods','no_permit','illegal_employment'],
  other: []
};
const BASES = ['saw','victim','told','rumour'];
// Reports describe what someone DID. Pointing at a whole nationality or group is refused.
const GROUP_RE = /\b(?:all|these|those|every|the)\s+(?:foreigners|illegals|aliens|nigerians|zimbabweans|mozambicans|pakistanis|somalis|ethiopians|bangladeshis|congolese|malawians|indians|chinese)\b|k[wv]erek[wv]ere|\b(?:must|should|need to)\s+be\s+(?:deported|chased|removed)\b|\bgo back (?:to|home)\b|\bsend them back\b|\bforeign[- ]owned\b/i;
let tipColsOk = false;
async function ensureTipCols(env) {
  if (tipColsOk) return;
  for (const c of ['subtype', 'basis']) {
    try { await env.DB.prepare('ALTER TABLE tips ADD COLUMN ' + c + ' TEXT').run(); } catch (e) { if (!/duplicate|already/i.test(String(e && e.message))) throw e; }
  }
  tipColsOk = true;
}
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
  if (GROUP_RE.test(description) || GROUP_RE.test(g('area') + ' ' + g('address'))) return fail('group_targeting');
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
    try {
      await ensureTipCols(env);
      const sub = g('sub'), basis = g('basis');
      await env.DB.prepare('UPDATE tips SET subtype = ?, basis = ? WHERE id = ?')
        .bind((SUBS[category] || []).includes(sub) ? sub : null, BASES.includes(basis) ? basis : null, tipId).run();
    } catch (_) {}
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
  const lg = await purgeLog(env);
  return { tips: results.length, pins: n ? n.n : 0, log: lg };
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
  if (u && u.locked_until > Date.now()) { await logAct(env, u.email, 'login.locked'); return fail('locked', 429); }
  if (!u || !timingEq(hash, u.pw_hash)) {
    if (u) {
      const failed = u.failed + 1;
      await env.DB.prepare('UPDATE screeners SET failed = ?, locked_until = ? WHERE id = ?')
        .bind(failed >= 5 ? 0 : failed, failed >= 5 ? Date.now() + 15 * 60000 : 0, u.id).run();
    }
    await logAct(env, u ? u.email : 'unknown', 'login.fail');
    return fail('invalid_login', 401);
  }
  await env.DB.prepare('UPDATE screeners SET failed = 0, locked_until = 0 WHERE id = ?').bind(u.id).run();
  await logAct(env, u.email, 'login');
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
  // Audit trail: every staff change is recorded (who, what, which record). Content such as tip text or passwords is never logged.
  const mut = method !== 'GET' && !['/login', '/setup', '/logout'].includes(sub) && !sub.startsWith('/ops/');
  let body = null, who = null;
  if (mut) { try { body = await request.clone().json(); } catch (_) {} who = await readSession(request, env); }
  const res = await adminInner(request, env, sub, method);
  if (mut && who && res.ok) {
    const id = (sub.match(/[0-9a-f]{8}-[0-9a-f-]{27}/) || [])[0];
    await logAct(env, who.email, method + ' ' + sub.replace(/[0-9a-f]{8}-[0-9a-f-]{27}/g, ':id'), id, safeDetail(body));
  }
  return res;
}
async function adminInner(request, env, sub, method) {
  if (method !== 'GET' && request.headers.get('x-mp') !== '1') return fail('forbidden', 403);
  if (sub === '/login' && method === 'POST') return login(request, env);
  if (sub === '/setup' && method === 'POST') return setup(request, env);

  const me = await readSession(request, env);
  if (!me) return fail('unauthorised', 401);
  const url = new URL(request.url);
  let m;

  if (sub === '/logout' && method === 'POST') return json({ ok: true }, 200, { 'set-cookie': cookie('', 0) });
  if (sub === '/me' && method === 'GET') return json({ email: me.email, role: me.role });
  if (sub.startsWith('/ops/')) {
    if (me.role !== 'admin') return fail('forbidden', 403);
    return (await opsRoutes(request, env, H, me, sub.slice(4), method)) || fail('not_found', 404);
  }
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
      await logAct(env, me.email, 'tip.view', m[1]);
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

  if (sub === '/demo' && method === 'POST') {
    if (me.role !== 'admin') return fail('forbidden', 403);
    const b = await readJson(request, 2000);
    if (!b || !['seed', 'clear'].includes(b.action)) return fail('invalid');
    return json(await demoData(env, b.action));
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
const OSM = 'https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png'; // OpenStreetMap standard tiles: no key, light use only. Set TILE_URL to a licensed provider (MapTiler, Stadia, Thunderforest) before a big launch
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
    headers: { 'user-agent': 'Spottaz/0.14 (+https://siza-app.pages.dev)', 'referer': 'https://siza-app.pages.dev/' },
    cf: { cacheEverything: true, cacheTtl: 604800 }
  }); } catch (e) { r = null; }
  if (!r || !r.ok) return new Response('tile unavailable', { status: 502, headers: { 'cache-control': 'no-store' } });
  return new Response(r.body, { headers: {
    'content-type': r.headers.get('content-type') || 'image/png',
    'cache-control': 'public, max-age=604800, stale-while-revalidate=86400', 'x-content-type-options': 'nosniff', 'referrer-policy': 'no-referrer'
  } });
}

/* ---------- places (shops, clinics, taxi ranks...) from OpenStreetMap, fetched by us so the provider never sees the user ---------- */
const POI_AM = 'restaurant|cafe|fast_food|bar|pub|pharmacy|hospital|clinic|police|fire_station|fuel|bank|atm|school|college|university|kindergarten|place_of_worship|library|community_centre|post_office|taxi|bus_station|toilets|car_wash|marketplace|cinema|townhall|courthouse|social_facility';
const POI_SH = 'supermarket|convenience|bakery|butcher|clothes|hairdresser|hardware|mobile_phone|car_repair|alcohol|mall|department_store|general|greengrocer';
const POI_LE = 'park|playground|fitness_centre|sports_centre|stadium';
const POI_TO = 'hotel|guest_house|museum|attraction';
async function poi(request, env) {
  const u = new URL(request.url);
  const [s, w, n, e] = ['s', 'w', 'n', 'e'].map(k => parseFloat(u.searchParams.get(k)));
  if ([s, w, n, e].some(v => !isFinite(v)) || n <= s || e <= w || n - s > 0.05 || e - w > 0.05) return json({ error: 'bad_box' }, 400);
  if (s < -35.5 || n > -21 || w < 16 || e > 33.5) return json({ error: 'out_of_area' }, 404);
  const bb = '(' + [s, w, n, e].map(v => v.toFixed(4)).join(',') + ')';
  const q = '[out:json][timeout:12];(' + [['amenity', POI_AM], ['shop', POI_SH], ['leisure', POI_LE], ['tourism', POI_TO]].map(([k, v]) => 'nwr["' + k + '"~"^(' + v + ')$"]' + bb + ';').join('') + ');out center 150;';
  let r;
  try { r = await fetch((env.OVERPASS_URL || 'https://overpass-api.de/api/interpreter') + '?data=' + encodeURIComponent(q), { headers: { 'user-agent': 'Spottaz/0.14 (+https://siza-app.pages.dev)' }, cf: { cacheEverything: true, cacheTtl: 86400 } }); } catch (_) { r = null; }
  if (!r || !r.ok) return json({ error: 'upstream' }, 502);
  let d; try { d = await r.json(); } catch (_) { return json({ error: 'upstream' }, 502); }
  const out = [];
  for (const el of (d.elements || [])) {
    const t = el.tags || {}, la = el.lat != null ? el.lat : el.center && el.center.lat, ln = el.lon != null ? el.lon : el.center && el.center.lon;
    if (la == null || ln == null) continue;
    const k = ['amenity', 'shop', 'leisure', 'tourism'].find(x => t[x]);
    if (!k) continue;
    out.push({ id: el.id, la: +la.toFixed(5), ln: +ln.toFixed(5), k, t: t[k], n: String(t.name || '').slice(0, 60) });
  }
  return json({ pois: out.slice(0, 150) }, 200, { 'cache-control': 'public, max-age=3600' });
}

/* ---------- destination search: addresses and places in South Africa, via our proxy (the provider never sees the device) ---------- */
async function geo(request, env) {
  const u = new URL(request.url);
  if (u.searchParams.has('lat')) { /* reverse: name a tapped spot. Rounded to 3 decimals (about 100 m) before it leaves us. */
    const la = Math.round(+u.searchParams.get('lat') * 1000) / 1000, ln = Math.round(+u.searchParams.get('lng') * 1000) / 1000;
    if (!isFinite(la) || !isFinite(ln) || la < -35.5 || la > -21 || ln < 16 || ln > 33.5) return json({ error: 'bad_query' }, 400);
    let r; try { r = await fetch((env.NOMINATIM_REV_URL || 'https://nominatim.openstreetmap.org/reverse') + '?format=jsonv2&zoom=17&lat=' + la + '&lon=' + ln, { headers: { 'user-agent': 'Spottaz/0.18 (+https://siza-app.pages.dev)', 'accept-language': 'en' }, signal: AbortSignal.timeout(6000) }); } catch (_) { r = null; }
    let d = null; try { d = r && r.ok ? await r.json() : null; } catch (_) {}
    const a = (d && d.address) || {};
    const road = a.road || a.pedestrian || a.neighbourhood || '', sub = a.suburb || a.neighbourhood || a.city_district || a.town || a.village || a.city || '';
    const name = [road, sub && sub !== road ? sub : ''].filter(Boolean).join(', ').slice(0, 80);
    const loc = a.city_district || a.town || a.village || a.suburb || '', city = a.city || a.municipality || '', area = [...new Set([loc, city, a.state].filter(Boolean))].join(', ').slice(0, 90);
    return json({ name: name || null, road: road || null, area: area || null }, 200, { 'cache-control': 'public, max-age=86400' });
  }
  const q = (u.searchParams.get('q') || '').trim().replace(/\s+/g, ' ');
  if (q.length < 3 || q.length > 80) return json({ error: 'bad_query' }, 400);
  const ab = { ave: 'avenue', rd: 'road', st: 'street', dr: 'drive', ln: 'lane', cres: 'crescent', cl: 'close', blvd: 'boulevard' }, q2 = q.replace(/\b(ave|rd|st|dr|ln|cres|cl|blvd)\b\.?/gi, m => ab[m.toLowerCase().replace('.', '')]);
  const vl = Math.round(+u.searchParams.get('vl') * 10) / 10, vg = Math.round(+u.searchParams.get('vg') * 10) / 10, vb = isFinite(vl) && isFinite(vg) && vl < -21 && vl > -35.5 && vg > 16 && vg < 33.5 ? '&viewbox=' + (vg - 0.4) + ',' + (vl + 0.4) + ',' + (vg + 0.4) + ',' + (vl - 0.4) : '';
  const ask = async (qq, bound) => { try { const rr = await fetch((env.NOMINATIM_URL || 'https://nominatim.openstreetmap.org/search') + '?format=jsonv2&limit=8&countrycodes=za' + vb + (bound && vb ? '&bounded=1' : '') + '&q=' + encodeURIComponent(qq), { headers: { 'user-agent': 'Spottaz/0.13 (+https://siza-app.pages.dev)', 'accept-language': 'en' }, signal: AbortSignal.timeout(8000) }); if (!rr.ok) return null; const dd = await rr.json(); return Array.isArray(dd) ? dd : []; } catch (_) { return null; } };
  let d = await ask(q2, true); if (d && !d.length) d = await ask(q2, false); if (d && !d.length && q2 !== q) d = await ask(q, false);
  if (d === null) return json({ error: 'upstream' }, 502);
  const out = d.map(x => ({ n: String(x.display_name || x.name || '').split(',').slice(0, 3).join(',').trim().slice(0, 90), la: +(+x.lat).toFixed(5), ln: +(+x.lon).toFixed(5) }))
    .filter(x => x.n && isFinite(x.la) && isFinite(x.ln) && x.la > -35.5 && x.la < -21 && x.ln > 16 && x.ln < 33.5);
  return json({ places: out }, 200, { 'cache-control': 'public, max-age=3600' });
}

/* ---------- weather and air quality for the home card (Open-Meteo, no key). Location is rounded to 0.1 degree, about 11 km. ---------- */
async function weather(request, env) {
  const u = new URL(request.url), lat = Math.round(+u.searchParams.get('lat') * 10) / 10, lon = Math.round(+u.searchParams.get('lon') * 10) / 10;
  if (!isFinite(lat) || !isFinite(lon) || lat < -35.5 || lat > -21 || lon < 16 || lon > 33.5) return json({ error: 'out_of_area' }, 400);
  const W = (env.WEATHER_URL || 'https://api.open-meteo.com/v1/forecast') + '?latitude=' + lat + '&longitude=' + lon + '&current=temperature_2m,weather_code,is_day&daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max,wind_speed_10m_max&forecast_days=5&timezone=Africa%2FJohannesburg';
  const A = (env.AQI_URL || 'https://air-quality-api.open-meteo.com/v1/air-quality') + '?latitude=' + lat + '&longitude=' + lon + '&current=european_aqi,pm2_5,pm10,ozone,nitrogen_dioxide,sulphur_dioxide,uv_index';
  const get = async url => { try { const r = await fetch(url, { headers: { 'user-agent': 'Spottaz/0.13 (+https://siza-app.pages.dev)' }, signal: AbortSignal.timeout(6000) }); return r.ok ? await r.json() : null; } catch (_) { return null; } };
  const [w, a] = await Promise.all([get(W), get(A)]);
  if (!w || !w.current || !isFinite(w.current.temperature_2m)) return json({ error: 'upstream' }, 502);
  const aqi = a && a.current && isFinite(a.current.european_aqi) ? Math.round(a.current.european_aqi) : null;
  const ac = a && a.current || {}, pol = {}; for (const k of ['pm2_5', 'pm10', 'ozone', 'nitrogen_dioxide', 'sulphur_dioxide', 'uv_index']) if (isFinite(ac[k])) pol[k] = Math.round(ac[k] * 10) / 10;
  const dd = w.daily && Array.isArray(w.daily.time) ? w.daily : null;
  const days = dd ? dd.time.slice(0, 5).map((d, i) => ({ d, code: dd.weather_code[i] | 0, hi: Math.round(dd.temperature_2m_max[i]), lo: Math.round(dd.temperature_2m_min[i]), rain: Math.round(dd.precipitation_probability_max ? dd.precipitation_probability_max[i] || 0 : 0), wind: Math.round(dd.wind_speed_10m_max ? dd.wind_speed_10m_max[i] || 0 : 0) })) : [];
  return json({ t: Math.round(w.current.temperature_2m), code: w.current.weather_code | 0, day: w.current.is_day ? 1 : 0, aqi, pol, days }, 200, { 'cache-control': 'public, max-age=1800' });
}

/* ---------- demo data for screeners (admin only). Tips are prefixed [DEMO]; demo map pins are never public. ---------- */
const DEMO_TIPS = [
  ['drugs', 'new', 'Cars stop outside the same house late at night, someone hands over small packages and the car leaves within a minute. Happens most evenings.'],
  ['corrupt_police', 'screening', 'An officer at a roadblock asked the driver for cash to let the car go without a fine. Happened on the evening of the 14th, around eight.'],
  ['illegal_trading', 'new', 'A shop is selling expired baby formula with the dates scratched off. It has been on the shelf for weeks.'],
  ['building_hijack', 'needs_info', 'A block of flats has been taken over and tenants are being made to pay rent to people who do not own the building.'],
  ['fake_docs', 'referred', 'Someone near the licensing office offers to sell a roadworthy certificate without any inspection for cash.'],
  ['corrupt_govt', 'screening', 'A municipal official told a small business owner the permit would only be processed after a payment on the side.'],
  ['violent_crime', 'new', 'A group meets every Friday near the taxi rank and robs people walking home after dark. Usually between nine and ten.'],
  ['cover_up', 'closed', 'Dumping of building waste into a stream behind the school, trucks come at night. The area has had a bad smell for a month.'],
  ['other', 'rejected', 'My neighbour is annoying and I think he is a criminal because of the way he looks.'],
  ['child_protection', 'new', 'A child in the street is often alone late at night and looks hungry. Adults nearby do not seem to care.']
];
async function demoData(env, action) {
  const q = (x, ...a) => env.DB.prepare(x).bind(...a);
  if (action === 'clear') {
    const c = await q("SELECT (SELECT COUNT(*) FROM tips WHERE description LIKE '[DEMO]%') AS t, (SELECT COUNT(*) FROM map_pins WHERE user_id LIKE 'demo-%') AS p, (SELECT COUNT(*) FROM map_users WHERE id LIKE 'demo-%') AS u").first();
    await env.DB.batch([q("DELETE FROM tips WHERE description LIKE '[DEMO]%'"), q("DELETE FROM map_pins WHERE user_id LIKE 'demo-%'"), q("DELETE FROM map_users WHERE id LIKE 'demo-%'")]);
    return { tips: c.t, pins: c.p, users: c.u };
  }
  const have = await q("SELECT COUNT(*) AS n FROM tips WHERE description LIKE '[DEMO]%'").first();
  if (have.n > 0) return { tips: 0, pins: 0, users: 0, already: true };
  const iso = h => new Date(Math.floor((Date.now() - h * 3600e3) / 60000) * 60000).toISOString();
  const stmts = [];
  const ids = DEMO_TIPS.map(() => crypto.randomUUID());
  for (let i = 0; i < DEMO_TIPS.length; i++) {
    const [cat, st, body] = DEMO_TIPS[i], ts = iso(6 + i * 29), up = iso(2 + i * 11);
    stmts.push(q("INSERT INTO tips (id, code_hash, category, description, area, address, when_text, language, evidence, source, status, referred_to, public_reply, created_at, updated_at) VALUES (?, ?, ?, ?, ?, NULL, ?, 'en', '[]', 'app', ?, ?, ?, ?, ?)",
      ids[i], await codeHash(env, newCode()), cat, '[DEMO] ' + body, ['Gauteng', 'Western Cape', 'KwaZulu-Natal', 'Eastern Cape'][i % 4], 'Recently', st,
      st === 'referred' ? 'Relevant authority (demo)' : null, st === 'needs_info' ? 'Can you tell us roughly what time this happens?' : st === 'referred' ? 'Thank you. This has been passed to the relevant authority.' : null, ts, up));
  }
  stmts.push(q("INSERT INTO tip_messages (tip_id, from_reporter, body, created_at) VALUES (?, 0, 'Can you tell us roughly what time this happens?', ?)", ids[3], iso(30)));
  stmts.push(q("INSERT INTO tip_messages (tip_id, from_reporter, body, created_at) VALUES (?, 1, 'Usually after 9pm, on weekends.', ?)", ids[3], iso(20)));
  const day = new Date().toISOString().slice(0, 10), now = Date.now();
  ['Demo Gecko', 'Demo Kudu', 'Demo Impala'].forEach((nm, i) => stmts.push(q('INSERT INTO map_users (id, secret_hash, pseudonym, created_day, banned) VALUES (?, ?, ?, ?, 0)', 'demo-u' + (i + 1), 'demo', nm, day)));
  const pins = [['demo-u1', 'suspicious', 'flagged'], ['demo-u2', 'hazard', 'flagged'], ['demo-u3', 'break_in', 'hidden']];
  pins.forEach(([u, c, st], i) => stmts.push(q("INSERT INTO map_pins (id, user_id, category, ci, cj, lat, lng, tags, created_at, expires_at, status) VALUES (?, ?, ?, ?, ?, ?, ?, '[]', ?, ?, ?)", crypto.randomUUID(), u, c, 1, i, -26.2 + i * 0.01, 28.05, now - 3600e3, now + 6 * 3600e3, st)));
  stmts.push(q("INSERT OR IGNORE INTO map_flags (pin_id, user_id, ts) SELECT id, 'demo-u1', ? FROM map_pins WHERE user_id LIKE 'demo-%' AND status = 'flagged'", now));
  await env.DB.batch(stmts);
  return { tips: DEMO_TIPS.length, pins: pins.length, users: 3 };
}

/* ---------- router ---------- */
export async function onRequest(context) {
  const { request, env, params } = context, waitUntil = p => context.waitUntil(p);
  try {
    const pp = (params.path || []).join('/');
    if (pp === 'poi' && request.method === 'GET') return await poi(request, env);
    if (pp === 'geo' && request.method === 'GET') return await geo(request, env);
    if (pp === 'weather' && request.method === 'GET') return await weather(request, env);
    const tm = pp.match(/^tiles\/(?:(sat|topo)\/)?(\d+)\/(\d+)\/(\d+)(?:\.png)?$/);
    if (tm && request.method === 'GET') return await tile(request, env, tm[1] || 'street', +tm[2], +tm[3], +tm[4]);
    if (!env.DB || !env.EVIDENCE || !env.SESSION_SECRET || !env.CODE_PEPPER) return fail('misconfigured', 500);
    const path = '/' + (params.path || []).join('/');
    const m = request.method;
    if (path === '/tips' && m === 'POST') return await submitTip(request, env);
    if (path === '/check' && m === 'POST') return await checkTip(request, env);
    if (path === '/message' && m === 'POST') return await reporterMessage(request, env);
    if (path === '/delete' && m === 'POST') return await deleteTip(request, env);
    if (path.startsWith('/map/')) return await handleMap(request, env, path.slice(4), H, waitUntil);
    if (path.startsWith('/admin/')) return await admin(request, env, path.slice(6), m);
    return fail('not_found', 404);
  } catch (e) {
    console.error('api_error', e && e.name);
    return fail('server_error', 500);
  }
}
