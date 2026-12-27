// Web Push (RFC 8030 + VAPID RFC 8292 + message encryption RFC 8291), written for Workers WebCrypto. No library, no account tied to a subscription.
const enc = new TextEncoder();
const b64u = {
  enc: b => { let s = ''; new Uint8Array(b).forEach(c => { s += String.fromCharCode(c); }); return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); },
  dec: s => { s = s.replace(/-/g, '+').replace(/_/g, '/'); while (s.length % 4) s += '='; const r = atob(s), o = new Uint8Array(r.length); for (let i = 0; i < r.length; i++) o[i] = r.charCodeAt(i); return o; }
};
const cat = (...a) => { const o = new Uint8Array(a.reduce((n, x) => n + x.length, 0)); let p = 0; a.forEach(x => { o.set(x, p); p += x.length; }); return o; };
async function hkdf(salt, ikm, info, len) {
  const k = await crypto.subtle.importKey('raw', ikm, 'HKDF', false, ['deriveBits']);
  return new Uint8Array(await crypto.subtle.deriveBits({ name: 'HKDF', hash: 'SHA-256', salt, info }, k, len * 8));
}
// opts.asPriv / opts.salt are for the RFC test vector only.
async function encryptPayload(p256dh, auth, payload, opts = {}) {
  const ua = b64u.dec(p256dh), authSecret = b64u.dec(auth);
  let asPub, asPrivKey;
  if (opts.asPriv) {
    const pub = b64u.dec(opts.asPub); asPub = pub;
    asPrivKey = await crypto.subtle.importKey('jwk', { kty: 'EC', crv: 'P-256', d: opts.asPriv, x: b64u.enc(pub.slice(1, 33)), y: b64u.enc(pub.slice(33, 65)) }, { name: 'ECDH', namedCurve: 'P-256' }, false, ['deriveBits']);
  } else {
    const kp = await crypto.subtle.generateKey({ name: 'ECDH', namedCurve: 'P-256' }, true, ['deriveBits']);
    asPub = new Uint8Array(await crypto.subtle.exportKey('raw', kp.publicKey)); asPrivKey = kp.privateKey;
  }
  const uaKey = await crypto.subtle.importKey('raw', ua, { name: 'ECDH', namedCurve: 'P-256' }, false, []);
  const shared = new Uint8Array(await crypto.subtle.deriveBits({ name: 'ECDH', public: uaKey }, asPrivKey, 256));
  const prk = await hkdf(authSecret, shared, cat(enc.encode('WebPush: info\0'), ua, asPub), 32);
  const salt = opts.salt ? b64u.dec(opts.salt) : crypto.getRandomValues(new Uint8Array(16));
  const cek = await hkdf(salt, prk, enc.encode('Content-Encoding: aes128gcm\0'), 16);
  const nonce = await hkdf(salt, prk, enc.encode('Content-Encoding: nonce\0'), 12);
  const key = await crypto.subtle.importKey('raw', cek, 'AES-GCM', false, ['encrypt']);
  const ct = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv: nonce }, key, cat(payload, new Uint8Array([2]))));
  return cat(salt, new Uint8Array([0, 0, 0x10, 0, 65]), asPub, ct);
}
async function vapidAuth(env, endpoint) {
  const pub = b64u.dec(env.VAPID_PUBLIC);
  const key = await crypto.subtle.importKey('jwk', { kty: 'EC', crv: 'P-256', d: env.VAPID_PRIVATE, x: b64u.enc(pub.slice(1, 33)), y: b64u.enc(pub.slice(33, 65)) }, { name: 'ECDSA', namedCurve: 'P-256' }, false, ['sign']);
  const head = b64u.enc(enc.encode(JSON.stringify({ typ: 'JWT', alg: 'ES256' })));
  const body = b64u.enc(enc.encode(JSON.stringify({ aud: new URL(endpoint).origin, exp: Math.floor(Date.now() / 1000) + 12 * 3600, sub: env.VAPID_SUBJECT || 'mailto:admin@siza-app.pages.dev' })));
  const sig = new Uint8Array(await crypto.subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, key, enc.encode(head + '.' + body)));
  return 'vapid t=' + head + '.' + body + '.' + b64u.enc(sig) + ', k=' + env.VAPID_PUBLIC;
}
async function sendPush(env, sub, obj) {
  const body = await encryptPayload(sub.p256dh, sub.auth, enc.encode(JSON.stringify(obj)));
  const r = await fetch(sub.endpoint, { method: 'POST', headers: { authorization: await vapidAuth(env, sub.endpoint), 'content-encoding': 'aes128gcm', 'content-type': 'application/octet-stream', ttl: '3600', urgency: 'high' }, body });
  return r.status;
}
const SQL = 'CREATE TABLE IF NOT EXISTS push_subs (endpoint TEXT PRIMARY KEY, p256dh TEXT NOT NULL, auth TEXT NOT NULL, la REAL NOT NULL, ln REAL NOT NULL, km INTEGER NOT NULL, created INTEGER NOT NULL)';
let ready = false;
async function ensure(env) { if (!ready) { await env.DB.prepare(SQL).run(); ready = true; } }
const hav = (a, b, c, d) => { const R = 6371, r = x => x * Math.PI / 180, dl = r(c - a), dn = r(d - b); const h = Math.sin(dl / 2) ** 2 + Math.cos(r(a)) * Math.cos(r(c)) * Math.sin(dn / 2) ** 2; return 2 * R * Math.asin(Math.sqrt(h)); };
const LBL = { break_in: 'Break-in', hijacking: 'Hijacking', robbery: 'Robbery', fire: 'Fire', gbv_response: 'Abuse response', suspicious: 'Suspicious activity', crash: 'Crash', roadblock: 'Road block' };
const PUSH_CATS = new Set(['break_in', 'hijacking', 'robbery', 'fire', 'gbv_response', 'suspicious', 'crash', 'roadblock']);
async function pushRoutes(request, env, path, H) {
  const m = request.method;
  if (path === '/push/key' && m === 'GET') return H.json({ key: env.VAPID_PUBLIC || null });
  if (!env.VAPID_PUBLIC || !env.VAPID_PRIVATE) return H.fail('push_off', 503);
  await ensure(env);
  if (path === '/push/sub' && m === 'POST') {
    const b = await request.json().catch(() => null);
    const e = b && b.endpoint, k = b && b.keys;
    if (typeof e !== 'string' || !/^https:\/\/[^\s]{10,600}$/.test(e) || !k || typeof k.p256dh !== 'string' || typeof k.auth !== 'string' || k.p256dh.length > 120 || k.auth.length > 40) return H.fail('invalid');
    const la = +b.lat, ln = +b.lng, km = [1, 2, 5, 10, 15, 40, 90].includes(+b.km) ? +b.km : 15;
    if (!(la > -36 && la < -21 && ln > 15 && ln < 34)) return H.fail('invalid');
    await env.DB.prepare('INSERT OR REPLACE INTO push_subs (endpoint, p256dh, auth, la, ln, km, created) VALUES (?, ?, ?, ?, ?, ?, ?)').bind(e, k.p256dh, k.auth, Math.round(la * 100) / 100, Math.round(ln * 100) / 100, km, Date.now()).run();
    return H.json({ ok: true });
  }
  if (path === '/push/unsub' && m === 'POST') {
    const b = await request.json().catch(() => null);
    if (b && typeof b.endpoint === 'string') await env.DB.prepare('DELETE FROM push_subs WHERE endpoint = ?').bind(b.endpoint).run();
    return H.json({ ok: true });
  }
  return null;
}
// Called after a new pin is stored. Sends to subscribers whose chosen radius reaches the pin. Coarse locations only.
async function notifyPin(env, pin) {
  const label = LBL[pin.category] || 'Alert';
  if (!env.VAPID_PUBLIC || !env.VAPID_PRIVATE || !PUSH_CATS.has(pin.category)) return;
  await ensure(env);
  const { results } = await env.DB.prepare('SELECT * FROM push_subs WHERE la BETWEEN ? AND ? AND ln BETWEEN ? AND ? LIMIT 300').bind(pin.lat - 1, pin.lat + 1, pin.lng - 1.2, pin.lng + 1.2).all();
  const near = results.filter(s => hav(s.la, s.ln, pin.lat, pin.lng) <= s.km);
  await Promise.all(near.map(async s => {
    try { const st = await sendPush(env, s, { t: label + ' reported near you', b: 'Tap to see it on the map. Reports come from neighbours and are not confirmed.', u: '/map' }); if (st === 404 || st === 410) await env.DB.prepare('DELETE FROM push_subs WHERE endpoint = ?').bind(s.endpoint).run(); } catch (_) { /* one bad endpoint must not stop the rest */ }
  }));
}

// ---- Spottaz safety-timer worker: runs every minute (Cloudflare cron). Sends a push when a timer runs out, and one last reminder 10 minutes later.
// It cannot message a trusted contact (no SMS service is connected): the person's own phone does that when they tap the notification.
export default {
  async scheduled(event, env, ctx) {
    const now = Date.now();
    const tbl = 'push_checkins';
    await env.DB.prepare('CREATE TABLE IF NOT EXISTS push_checkins (endpoint TEXT PRIMARY KEY, due INTEGER NOT NULL, state TEXT NOT NULL, prompted INTEGER)').run();
    const { results } = await env.DB.prepare("SELECT c.endpoint, c.state, c.due, c.prompted, s.p256dh, s.auth FROM push_checkins c JOIN push_subs s ON s.endpoint = c.endpoint WHERE (c.state = 'pending' AND c.due <= ?) OR (c.state = 'prompted' AND c.prompted <= ?) LIMIT 200").bind(now, now - 10 * 60000).all();
    await Promise.all(results.map(async r => {
      const last = r.state === 'prompted';
      try {
        const st = await sendPush(env, r, last
          ? { t: 'Spottaz: no check-in yet', b: 'Tap to check in. If you are in danger, call 10111 or 112.', u: '/map#sos' }
          : { t: 'Spottaz safety check-in', b: 'Your timer has run out. Tap to say you are OK or to ask for help.', u: '/map#sos' });
        if (st === 404 || st === 410) { await env.DB.prepare('DELETE FROM push_checkins WHERE endpoint = ?').bind(r.endpoint).run(); return; }
      } catch (_) { return; }
      if (last) await env.DB.prepare('DELETE FROM push_checkins WHERE endpoint = ?').bind(r.endpoint).run();
      else await env.DB.prepare("UPDATE push_checkins SET state = 'prompted', prompted = ? WHERE endpoint = ?").bind(now, r.endpoint).run();
    }));
    await env.DB.prepare('DELETE FROM push_checkins WHERE due < ?').bind(now - 24 * 3600000).run();
  }
};
