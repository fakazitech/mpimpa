// Street cred: points from real activity, levels, avatars, leaderboard and the inbox. Pseudonymous: nothing here links to a person.
export const AV = ['🦁', '🐘', '🦏', '🐆', '🦒', '🦓', '🐃', '🦅', '🐊', '🦛', '🐢', '🦉', '🐍', '🦔', '🐧', '🌵', '🔥', '⭐', '🏔️', '🌊'];
const LEVELS = [[0, 'Scout', 'Random reporter'], [100, 'iQhawe', 'Dedicated reporter'], [500, 'The Don', 'Community leader']];
const DAY = 86400000;
let ready = false;
async function ensure(env) {
  if (ready) return;
  for (const s of ['ALTER TABLE map_users ADD COLUMN avatar TEXT', 'ALTER TABLE map_users ADD COLUMN lb INTEGER NOT NULL DEFAULT 1']) { try { await env.DB.prepare(s).run(); } catch (_) {} }
  await env.DB.prepare("CREATE TABLE IF NOT EXISTS map_comments (id TEXT PRIMARY KEY, pin_id TEXT NOT NULL, user_id TEXT NOT NULL, text TEXT NOT NULL, ts INTEGER NOT NULL, status TEXT NOT NULL DEFAULT 'ok')").run();
  await env.DB.prepare('CREATE TABLE IF NOT EXISTS map_inbox (id TEXT PRIMARY KEY, user_id TEXT NOT NULL, kind TEXT NOT NULL, ref TEXT, text TEXT NOT NULL, ts INTEGER NOT NULL, read INTEGER NOT NULL DEFAULT 0)').run();
  await env.DB.prepare('CREATE INDEX IF NOT EXISTS inbox_user ON map_inbox(user_id, ts)').run();
  ready = true;
}
export const levelOf = pts => { let i = 0; LEVELS.forEach((l, j) => { if (pts >= l[0]) i = j; }); const nx = LEVELS[i + 1]; return { level: i + 1, name: LEVELS[i][1], gloss: LEVELS[i][2], from: LEVELS[i][0], next: nx ? nx[0] : null }; };
// 10 per report, 2 per "still there" received, 2 per comment, 1 per vote cast
const AGG = "SELECT user_id, SUM(p) AS pts FROM (" +
  "SELECT user_id, 10 * COUNT(*) AS p FROM map_pins WHERE status != 'removed' AND created_at >= ?1 GROUP BY user_id UNION ALL " +
  "SELECT user_id, COUNT(*) FROM map_votes WHERE ts >= ?1 GROUP BY user_id UNION ALL " +
  "SELECT user_id, 2 * COUNT(*) FROM map_comments WHERE ts >= ?1 AND status = 'ok' GROUP BY user_id UNION ALL " +
  "SELECT pn.user_id, 2 * COUNT(*) FROM map_votes v JOIN map_pins pn ON pn.id = v.pin_id WHERE v.vote = 1 AND v.ts >= ?1 AND v.user_id != pn.user_id GROUP BY pn.user_id" +
  ") GROUP BY user_id";
async function board(env, since) {
  return (await env.DB.prepare('SELECT a.user_id AS id, a.pts, u.pseudonym, u.avatar, u.lb FROM (' + AGG + ') a JOIN map_users u ON u.id = a.user_id WHERE u.banned = 0 ORDER BY a.pts DESC LIMIT 500').bind(since).all()).results || [];
}
export async function notify(env, userId, kind, ref, text) {
  try {
    await ensure(env);
    await env.DB.prepare('INSERT INTO map_inbox (id, user_id, kind, ref, text, ts) VALUES (?, ?, ?, ?, ?, ?)').bind(crypto.randomUUID(), userId, kind, ref || null, String(text).slice(0, 160), Date.now()).run();
    await env.DB.prepare('DELETE FROM map_inbox WHERE user_id = ? AND id NOT IN (SELECT id FROM map_inbox WHERE user_id = ? ORDER BY ts DESC LIMIT 100)').bind(userId, userId).run();
  } catch (_) {}
}
const pub = r => ({ name: r.pseudonym, avatar: r.avatar || '', pts: r.pts, lvl: levelOf(r.pts).name });
export async function credRoutes(request, env, H, me, path, m) {
  if (!['/me', '/me/activity', '/me/avatar', '/me/lb', '/leaderboard', '/inbox', '/inbox/read'].includes(path)) return null;
  await ensure(env);
  if (path === '/me' && m === 'GET') {
    const all = await board(env, 0), i = all.findIndex(r => r.id === me.id), mine = i >= 0 ? all[i].pts : 0;
    const u = await env.DB.prepare('SELECT avatar, lb, created_day FROM map_users WHERE id = ?').bind(me.id).first() || {};
    const c = await env.DB.prepare("SELECT (SELECT COUNT(*) FROM map_pins WHERE user_id = ?1 AND status != 'removed') AS reports, (SELECT COUNT(*) FROM map_votes v JOIN map_pins pn ON pn.id = v.pin_id WHERE pn.user_id = ?1 AND v.vote = 1) AS confirms, (SELECT COUNT(*) FROM map_votes WHERE user_id = ?1) AS votes, (SELECT COUNT(*) FROM map_comments WHERE user_id = ?1 AND status = 'ok') AS comments, (SELECT COUNT(*) FROM map_inbox WHERE user_id = ?1 AND read = 0) AS unread").bind(me.id).first();
    return H.json({ pseudonym: me.pseudonym, avatar: u.avatar || '', lb: u.lb !== 0, since: u.created_day, pts: mine, ...levelOf(mine), rank: i >= 0 ? i + 1 : null, of: all.length, ...c });
  }
  if (path === '/me/activity' && m === 'GET') { // your own reports, confirmations, votes and comments (the phone asks only for its own)
    const k = new URL(request.url).searchParams.get('k'), Q = {
      reports: "SELECT p.id, p.category, p.created_at AS ts, p.lat, p.lng, (SELECT COUNT(*) FROM map_votes v WHERE v.pin_id = p.id AND v.vote = 1) AS n, NULL AS text FROM map_pins p WHERE p.user_id = ?1 AND p.status != 'removed' ORDER BY p.created_at DESC LIMIT 40",
      confirms: "SELECT p.id, p.category, p.created_at AS ts, p.lat, p.lng, COUNT(*) AS n, NULL AS text FROM map_pins p JOIN map_votes v ON v.pin_id = p.id AND v.vote = 1 WHERE p.user_id = ?1 GROUP BY p.id ORDER BY p.created_at DESC LIMIT 40",
      votes: "SELECT p.id, p.category, p.created_at AS ts, p.lat, p.lng, v.vote AS n, NULL AS text FROM map_votes v JOIN map_pins p ON p.id = v.pin_id WHERE v.user_id = ?1 ORDER BY p.created_at DESC LIMIT 40",
      comments: "SELECT p.id, p.category, c.ts AS ts, p.lat, p.lng, 0 AS n, c.text AS text FROM map_comments c JOIN map_pins p ON p.id = c.pin_id WHERE c.user_id = ?1 AND c.status = 'ok' ORDER BY c.ts DESC LIMIT 40"
    };
    if (!Q[k]) return H.fail('invalid');
    const { results } = await env.DB.prepare(Q[k]).bind(me.id).all();
    return H.json({ items: results.map(r => ({ id: r.id, category: r.category, ts: r.ts, n: r.n, text: r.text ? String(r.text).slice(0, 140) : null })) });
  }
  if (path === '/me/avatar' && m === 'POST') {
    const b = await H.readJson(request), a = b && typeof b.avatar === 'string' ? b.avatar.split('|') : [];
    if (!AV.includes(a[0]) || !/^[0-7]$/.test(a[1] || '')) return H.fail('invalid');
    await env.DB.prepare('UPDATE map_users SET avatar = ? WHERE id = ?').bind(a[0] + '|' + a[1], me.id).run(); return H.json({ ok: true });
  }
  if (path === '/me/lb' && m === 'POST') {
    const b = await H.readJson(request); if (!b || typeof b.show !== 'boolean') return H.fail('invalid');
    await env.DB.prepare('UPDATE map_users SET lb = ? WHERE id = ?').bind(b.show ? 1 : 0, me.id).run(); return H.json({ ok: true });
  }
  if (path === '/leaderboard' && m === 'GET') {
    const wk = new URL(request.url).searchParams.get('p') !== 'all', all = await board(env, wk ? Date.now() - 7 * DAY : 0);
    const top = all.filter(r => r.lb !== 0).slice(0, 20).map(r => ({ ...pub(r), me: r.id === me.id })), i = all.findIndex(r => r.id === me.id);
    return H.json({ week: wk, top, me: i >= 0 ? { rank: i + 1, pts: all[i].pts } : null });
  }
  if (path === '/inbox' && m === 'GET') {
    const rows = (await env.DB.prepare('SELECT id, kind, ref, text, ts, read FROM map_inbox WHERE user_id = ? ORDER BY ts DESC LIMIT 50').bind(me.id).all()).results || [];
    return H.json({ items: rows.map(r => ({ ...r, read: !!r.read })) });
  }
  if (path === '/inbox/read' && m === 'POST') { await env.DB.prepare('UPDATE map_inbox SET read = 1 WHERE user_id = ?').bind(me.id).run(); return H.json({ ok: true }); }
  return null;
}
