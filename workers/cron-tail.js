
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
