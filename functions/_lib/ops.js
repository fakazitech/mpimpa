// Admin operations: audit log, aggregate reports and runtime controls (kill switches).
// Privacy: the log holds staff emails and action names only. No tip text, no member locations, no IP addresses.
const DAY = 86400000;
let ready = false;
async function ensure(env) {
  if (ready) return;
  await env.DB.prepare('CREATE TABLE IF NOT EXISTS admin_log (id INTEGER PRIMARY KEY AUTOINCREMENT, ts INTEGER NOT NULL, actor TEXT NOT NULL, action TEXT NOT NULL, target TEXT, detail TEXT)').run();
  await env.DB.prepare('CREATE INDEX IF NOT EXISTS admin_log_ts ON admin_log(ts)').run();
  await env.DB.prepare('CREATE TABLE IF NOT EXISTS admin_ctl (k TEXT PRIMARY KEY, v TEXT NOT NULL)').run();
  ready = true;
}

/* ---------- audit log (best effort: never blocks the action it records) ---------- */
export async function logAct(env, actor, action, target, detail) {
  try {
    await ensure(env);
    await env.DB.prepare('INSERT INTO admin_log (ts, actor, action, target, detail) VALUES (?, ?, ?, ?, ?)')
      .bind(Date.now(), String(actor || '-').slice(0, 120), String(action).slice(0, 80), target ? String(target).slice(0, 60) : null, detail ? String(detail).slice(0, 200) : null).run();
  } catch (_) {}
}
const SAFE = ['status', 'stage', 'role', 'action', 'kind', 'category', 'active', 'needs_info', 'push', 'referred_to'];
export function safeDetail(b) {
  if (!b || typeof b !== 'object') return null;
  const o = [];
  for (const k of SAFE) if (k in b && b[k] != null && typeof b[k] !== 'object') o.push(k + '=' + String(b[k]).slice(0, 40));
  if (typeof b.email === 'string') o.push('email=' + b.email.slice(0, 80));
  return o.join(' ') || null;
}
export async function purgeLog(env) {
  try { await ensure(env); const r = await env.DB.prepare('DELETE FROM admin_log WHERE ts < ?').bind(Date.now() - 180 * DAY).run(); return (r.meta && r.meta.changes) || 0; } catch (_) { return 0; }
}

/* ---------- controls ---------- */
export const CTL_KEYS = ['pause_pins', 'pause_comments', 'pause_chat', 'pause_join'];
let cache = null, cacheAt = 0;
export async function getCtl(env, fresh) {
  if (!fresh && cache && Date.now() - cacheAt < 15000) return cache;
  const c = { pause_pins: 0, pause_comments: 0, pause_chat: 0, pause_join: 0, notice: '', off: [] };
  try {
    await ensure(env);
    const { results } = await env.DB.prepare('SELECT k, v FROM admin_ctl').all();
    for (const r of results || []) {
      if (CTL_KEYS.includes(r.k)) c[r.k] = r.v === '1' ? 1 : 0;
      else if (r.k === 'notice') c.notice = r.v.slice(0, 160);
      else if (r.k === 'off') c.off = r.v.split(',').filter(x => /^[a-z_]{2,30}$/.test(x));
    }
  } catch (_) {}
  cache = c; cacheAt = Date.now();
  return c;
}
export const publicCtl = c => ({ pins: !c.pause_pins, comments: !c.pause_comments, chat: !c.pause_chat, join: !c.pause_join, notice: c.notice, off: c.off });
async function setCtl(env, k, v) { await env.DB.prepare('INSERT INTO admin_ctl (k, v) VALUES (?, ?) ON CONFLICT(k) DO UPDATE SET v = excluded.v').bind(k, v).run(); }

// Called by the map router before member writes. Returns an error key, or null to let the request through.
export async function blocked(request, env, path, m) {
  if (m !== 'POST') return null;
  const isPin = path === '/pins', isCom = /^\/pins\/[0-9a-f-]{36}\/comments$/.test(path), isChat = path === '/chat' || path === '/threads' || /^\/threads\/[0-9a-f-]{36}/.test(path), isJoin = path === '/join';
  if (!isPin && !isCom && !isChat && !isJoin) return null;
  const c = await getCtl(env);
  if (isPin) {
    if (c.pause_pins) return 'paused';
    if (c.off.length) { try { const b = await request.clone().json(); if (b && c.off.includes(b.category)) return 'category_off'; } catch (_) {} }
  }
  if (isCom && c.pause_comments) return 'paused';
  if (isChat && c.pause_chat) return 'paused';
  if (isJoin && c.pause_join) return 'paused';
  return null;
}

/* ---------- reports (aggregates only) ---------- */
// POPIA: totals only. A count under 3 is shown as "<3" so a single tip or report cannot point at a person.
const sup = n => n > 0 && n < 3 ? '<3' : n;
const supObj = o => Object.fromEntries(Object.entries(o).map(([k, v]) => [k, sup(v)]));
const one = async (env, sql, ...a) => { try { const r = await env.DB.prepare(sql).bind(...a).first(); return r ? Object.values(r)[0] || 0 : 0; } catch (_) { return 0; } };
const all = async (env, sql, ...a) => { try { return (await env.DB.prepare(sql).bind(...a).all()).results || []; } catch (_) { return []; } };
export async function report(env, days) {
  days = Math.min(Math.max(days | 0 || 14, 1), 90);
  const now = Date.now(), d1 = now - DAY, d7 = now - 7 * DAY, d30 = now - 30 * DAY, dN = now - days * DAY;
  const iso = ms => new Date(ms).toISOString();
  const tipBy = async col => Object.fromEntries((await all(env, 'SELECT ' + col + ' AS k, COUNT(*) AS n FROM tips GROUP BY ' + col)).map(r => [r.k, r.n]));
  const tipCat30 = Object.fromEntries((await all(env, 'SELECT category AS k, COUNT(*) AS n FROM tips WHERE created_at >= ? GROUP BY category ORDER BY n DESC', iso(d30))).map(r => [r.k, r.n]));
  const oldest = await env.DB.prepare("SELECT MIN(created_at) AS t FROM tips WHERE status IN ('new','screening','needs_info')").first().catch(() => null);
  const oldestH = oldest && oldest.t ? Math.round((now - Date.parse(oldest.t)) / 36e5) : 0;
  const tipsDay = await all(env, "SELECT substr(created_at,1,10) AS d, COUNT(*) AS n FROM tips WHERE created_at >= ? GROUP BY d", iso(dN));
  const pinsDay = await all(env, "SELECT date(created_at/1000,'unixepoch') AS d, COUNT(*) AS n FROM map_pins WHERE created_at >= ? GROUP BY d", dN);
  const usersDay = await all(env, 'SELECT created_day AS d, COUNT(*) AS n FROM map_users WHERE created_day >= ? GROUP BY d', iso(dN).slice(0, 10));
  const series = [];
  for (let i = days - 1; i >= 0; i--) {
    const d = iso(now - i * DAY).slice(0, 10), f = a => (a.find(r => r.d === d) || {}).n || 0;
    series.push({ d, pins: f(pinsDay), tips: f(tipsDay), members: f(usersDay) });
  }
  const pinCat = await all(env, "SELECT category AS k, COUNT(*) AS n FROM map_pins WHERE created_at >= ? AND status != 'removed' GROUP BY category ORDER BY n DESC LIMIT 25", d30);
  const areas = await all(env, "SELECT ROUND(lat,2) AS la, ROUND(lng,2) AS ln, COUNT(*) AS n FROM map_pins WHERE created_at >= ? AND status != 'removed' GROUP BY la, ln ORDER BY n DESC LIMIT 8", d30);
  const log7 = await all(env, 'SELECT action, COUNT(*) AS n FROM admin_log WHERE ts >= ? GROUP BY action ORDER BY n DESC LIMIT 8', d7);
  return {
    at: now, days,
    tips: {
      total: await one(env, 'SELECT COUNT(*) FROM tips'), open: await one(env, "SELECT COUNT(*) FROM tips WHERE status IN ('new','screening','needs_info')"),
      new: await one(env, "SELECT COUNT(*) FROM tips WHERE status = 'new'"), day: await one(env, 'SELECT COUNT(*) FROM tips WHERE created_at >= ?', iso(d1)),
      week: await one(env, 'SELECT COUNT(*) FROM tips WHERE created_at >= ?', iso(d7)), oldestOpenHours: oldestH,
      byStatus: supObj(await tipBy('status')), byCategory30: supObj(tipCat30)
    },
    map: {
      activePins: await one(env, "SELECT COUNT(*) FROM map_pins WHERE status = 'active' AND expires_at > ?", now),
      flagged: await one(env, "SELECT COUNT(*) FROM map_pins WHERE status = 'flagged'"), hidden: await one(env, "SELECT COUNT(*) FROM map_pins WHERE status = 'hidden'"),
      day: await one(env, 'SELECT COUNT(*) FROM map_pins WHERE created_at >= ?', d1), week: await one(env, 'SELECT COUNT(*) FROM map_pins WHERE created_at >= ?', d7), month: await one(env, 'SELECT COUNT(*) FROM map_pins WHERE created_at >= ?', d30),
      speedtraps30: await one(env, "SELECT COUNT(*) FROM map_pins WHERE category = 'speedtrap' AND created_at >= ?", d30),
      confirms7: await one(env, 'SELECT COUNT(*) FROM map_votes WHERE vote = 1 AND ts >= ?', d7),
      members: await one(env, 'SELECT COUNT(*) FROM map_users WHERE banned = 0'), banned: await one(env, 'SELECT COUNT(*) FROM map_users WHERE banned = 1'),
      newMembers7: await one(env, 'SELECT COUNT(*) FROM map_users WHERE created_day >= ?', iso(d7).slice(0, 10)),
      comments7: await one(env, "SELECT COUNT(*) FROM map_comments WHERE ts >= ? AND status = 'ok'", d7), commentsFlagged: await one(env, "SELECT COUNT(*) FROM map_comments WHERE status = 'flagged'"),
      chat24: await one(env, "SELECT COUNT(*) FROM map_chat WHERE ts >= ? AND status = 'ok'", d1),
      pushSubs: await one(env, 'SELECT COUNT(*) FROM push_subs'), alertsLive: await one(env, 'SELECT COUNT(*) FROM official_alerts WHERE removed = 0 AND expires_at > ?', now),
      sponsorsLive: await one(env, 'SELECT COUNT(*) FROM map_sponsors WHERE active = 1 AND ends > ?', now),
      byCategory30: pinCat.map(c => ({ k: c.k, n: sup(c.n) })), topAreas: areas.filter(a => a.n >= 3), suspects: (await suspects(env)).list.length
    },
    series, staffActions7: log7
  };
}

/* ---------- abuse watch: scores accounts on behaviour only (counts and timing), never on content or location ---------- */
let rvReady = false;
async function ensureRv(env) { if (rvReady) return; await env.DB.prepare('CREATE TABLE IF NOT EXISTS map_review (user_id TEXT PRIMARY KEY, state TEXT NOT NULL, ts INTEGER NOT NULL)').run(); rvReady = true; }
const W = { burst: 2, teleport: 3, flagged_content: 3, repeat_text: 2, new_burst: 2, vote_stuffing: 2, mass_flagging: 2 };
export const WHY = { burst: 'Many reports within an hour', teleport: 'Reports far apart within minutes', flagged_content: 'Most recent reports were flagged or removed', repeat_text: 'Same text posted again and again', new_burst: 'Brand new account, very busy', vote_stuffing: 'Unusually many votes in an hour', mass_flagging: 'Flags many reports in an hour' };
export async function suspects(env) {
  await ensureRv(env);
  const now = Date.now(), h1 = now - 3600e3, d1 = now - DAY, d7 = now - 7 * DAY, acc = {};
  const add = (id, k, n) => { if (!id) return; const a = acc[id] || (acc[id] = { why: {}, n: 0 }); a.why[k] = 1; a.n += n || 0; };
  for (const r of await all(env, 'SELECT user_id, COUNT(*) n FROM map_pins WHERE created_at >= ? GROUP BY user_id HAVING n >= 12', h1)) add(r.user_id, 'burst', r.n);
  for (const r of await all(env, 'SELECT DISTINCT a.user_id FROM map_pins a JOIN map_pins b ON a.user_id = b.user_id AND a.id < b.id AND ABS(a.created_at - b.created_at) < 900000 AND (ABS(a.lat - b.lat) > 0.5 OR ABS(a.lng - b.lng) > 0.5) WHERE a.created_at >= ?', d1)) add(r.user_id, 'teleport');
  for (const r of await all(env, "SELECT user_id, COUNT(*) t, SUM(status IN ('removed','flagged','hidden')) b FROM map_pins WHERE created_at >= ? GROUP BY user_id HAVING b >= 3 AND b * 2 >= t", d7)) add(r.user_id, 'flagged_content', r.b);
  for (const t of ['map_comments', 'map_chat']) for (const r of await all(env, 'SELECT user_id, COUNT(*) n FROM ' + t + ' WHERE ts >= ? GROUP BY user_id, text HAVING n >= 3', d1)) add(r.user_id, 'repeat_text', r.n);
  for (const r of await all(env, 'SELECT user_id, COUNT(*) n FROM map_votes WHERE ts >= ? GROUP BY user_id HAVING n >= 35', h1)) add(r.user_id, 'vote_stuffing', r.n);
  for (const r of await all(env, 'SELECT user_id, COUNT(*) n FROM map_flags WHERE ts >= ? GROUP BY user_id HAVING n >= 9', h1)) add(r.user_id, 'mass_flagging', r.n);
  const yday = new Date(now - DAY).toISOString().slice(0, 10);
  for (const r of await all(env, "SELECT u.id user_id, (SELECT COUNT(*) FROM map_pins WHERE user_id = u.id AND created_at >= ?1) + (SELECT COUNT(*) FROM map_votes WHERE user_id = u.id AND ts >= ?1) + (SELECT COUNT(*) FROM map_comments WHERE user_id = u.id AND ts >= ?1) n FROM map_users u WHERE u.created_day >= ?2 AND u.banned = 0 AND n >= 25", d1, yday)) add(r.user_id, 'new_burst', r.n);
  const ids = Object.keys(acc), list = [];
  if (ids.length) {
    const ph = ids.map(() => '?').join(',');
    const us = await all(env, 'SELECT id, pseudonym, created_day, banned FROM map_users WHERE id IN (' + ph + ')', ...ids);
    const cl = new Set((await all(env, "SELECT user_id FROM map_review WHERE state = 'cleared' AND ts >= ? AND user_id IN (" + ph + ')', d7, ...ids)).map(r => r.user_id));
    for (const u of us) {
      if (u.banned || cl.has(u.id)) continue;
      const a = acc[u.id], score = Object.keys(a.why).reduce((t, k) => t + W[k], 0);
      list.push({ id: u.id, pseudonym: u.pseudonym, joined: u.created_day, score, level: score >= 5 ? 'high' : score >= 3 ? 'medium' : 'low', why: Object.keys(a.why).map(k => WHY[k]) });
    }
    list.sort((x, y) => y.score - x.score);
  }
  const td = new Date(now).toISOString().slice(0, 10), today = await one(env, 'SELECT COUNT(*) FROM map_users WHERE created_day = ?', td);
  const avg = (await one(env, 'SELECT COUNT(*) FROM map_users WHERE created_day >= ? AND created_day < ?', new Date(now - 8 * DAY).toISOString().slice(0, 10), td)) / 7;
  return { list: list.slice(0, 50), wave: today >= 20 && today >= 3 * Math.max(avg, 5) ? { today, avg: Math.round(avg) } : null };
}

/* ---------- routes (admin role only; the caller has verified the session) ---------- */
export async function opsRoutes(request, env, H, me, sub, method) {
  let x;
  if (sub === '/report' && method === 'GET') return H.json(await report(env, +new URL(request.url).searchParams.get('days')));
  if (sub === '/log' && method === 'GET') {
    await ensure(env);
    const u = new URL(request.url), q = (u.searchParams.get('q') || '').trim().slice(0, 40);
    const like = '%' + q.replace(/[%_]/g, '') + '%';
    const { results } = await env.DB.prepare("SELECT id, ts, actor, action, target, detail FROM admin_log WHERE id < ? AND (action LIKE ? OR actor LIKE ? OR IFNULL(target,'') LIKE ? OR IFNULL(detail,'') LIKE ?) ORDER BY id DESC LIMIT 100")
      .bind(+u.searchParams.get('beforeId') || 9e15, like, like, like, like).all();
    return H.json({ log: results });
  }
  if (sub === '/suspects' && method === 'GET') return H.json(await suspects(env));
  if ((x = sub.match(/^\/users\/([0-9a-f-]{36})\/clear$/)) && method === 'POST') {
    await ensureRv(env);
    await env.DB.prepare("INSERT INTO map_review (user_id, state, ts) VALUES (?, 'cleared', ?) ON CONFLICT(user_id) DO UPDATE SET state = 'cleared', ts = excluded.ts").bind(x[1], Date.now()).run();
    await logAct(env, me.email, 'user.cleared', x[1]);
    return H.json({ ok: true });
  }
  if (sub === '/ctl' && method === 'GET') { const c = await getCtl(env, true); return H.json({ ...c }); }
  if (sub === '/ctl' && method === 'POST') {
    const b = await H.readJson(request, 4000); if (!b) return H.fail('invalid');
    await ensure(env); const ch = [];
    for (const k of CTL_KEYS) if (k in b) { const v = b[k] ? '1' : '0'; await setCtl(env, k, v); ch.push(k + '=' + v); }
    if ('notice' in b) { const t = String(b.notice || '').replace(/[<>]/g, '').trim().slice(0, 160); await setCtl(env, 'notice', t); ch.push('notice=' + (t ? 'set' : 'cleared')); }
    if ('off' in b && Array.isArray(b.off)) { const o = [...new Set(b.off.filter(c => typeof c === 'string' && /^[a-z_]{2,30}$/.test(c)))].slice(0, 40); await setCtl(env, 'off', o.join(',')); ch.push('off=' + o.length); }
    cache = null;
    await logAct(env, me.email, 'ctl.set', null, ch.join(' '));
    return H.json({ ok: true, ...(await getCtl(env, true)) });
  }
  if (sub === '/users' && method === 'GET') {
    const q = (new URL(request.url).searchParams.get('q') || '').trim().slice(0, 40);
    const { results } = q
      ? await env.DB.prepare('SELECT id, pseudonym, created_day, banned FROM map_users WHERE pseudonym LIKE ? ORDER BY banned DESC, created_day DESC LIMIT 30').bind('%' + q.replace(/[%_]/g, '') + '%').all()
      : await env.DB.prepare('SELECT id, pseudonym, created_day, banned FROM map_users WHERE banned = 1 ORDER BY created_day DESC LIMIT 50').all();
    return H.json({ users: (results || []).map(r => ({ ...r, banned: !!r.banned })) });
  }
  if ((x = sub.match(/^\/users\/([0-9a-f-]{36})\/unban$/)) && method === 'POST') {
    await env.DB.prepare('UPDATE map_users SET banned = 0 WHERE id = ?').bind(x[1]).run();
    await logAct(env, me.email, 'user.unban', x[1]);
    return H.json({ ok: true });
  }
  return null;
}
