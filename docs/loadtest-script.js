const fs = require('fs'); const B = 'http://localhost:8788/api/map';
const pows = JSON.parse(fs.readFileSync('pow.json')); const res = {};
const pct = (a, p) => a.length ? a.slice().sort((x, y) => x - y)[Math.min(a.length - 1, Math.floor(a.length * p))] : 0;
async function run(name, items, conc, fn) {
  const lat = [], codes = {}; let i = 0; const t0 = Date.now();
  await Promise.all(Array.from({ length: conc }, async () => { while (i < items.length) { const it = items[i++], s = performance.now(); let c; try { c = await fn(it); } catch (e) { c = 'neterr'; } lat.push(performance.now() - s); codes[c] = (codes[c] || 0) + 1; } }));
  const sec = (Date.now() - t0) / 1000; res[name] = { n: items.length, conc, sec: +sec.toFixed(1), rps: Math.round(items.length / sec), p50: Math.round(pct(lat, .5)), p95: Math.round(pct(lat, .95)), p99: Math.round(pct(lat, .99)), max: Math.round(Math.max(...lat)), codes };
  console.log(name, JSON.stringify(res[name])); fs.writeFileSync('results.json', JSON.stringify(res, null, 1));
}
const CATS = ['break_in', 'hijacking', 'crash', 'fire', 'flood', 'pothole', 'traffic', 'suspicious', 'hazard', 'outage'];
(async () => {
  const users = [];
  await run('join', pows, 100, async p => { const r = await fetch(B + '/join', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(p) }); if (r.ok) users.push((await r.json()).token); return r.status; });
  console.log('users', users.length);
  const H = t => ({ 'content-type': 'application/json', authorization: 'Bearer ' + t });
  // spike: every user files one report at the same moment (Cape Town metro, ~25 km box), as hard as this machine can push
  await run('spike_report', users, 1000, async t => { const i = Math.random(); const r = await fetch(B + '/pins', { method: 'POST', headers: H(t), body: JSON.stringify({ category: CATS[Math.floor(Math.random() * CATS.length)], lat: -33.95 + Math.random() * 0.25, lng: 18.4 + Math.random() * 0.35, tags: [] }) }); await r.text(); return r.status; });
  // read spike: everyone opens the map / feed / home at once
  const q = () => 'lat=' + (-33.95 + Math.random() * 0.25).toFixed(3) + '&lng=' + (18.4 + Math.random() * 0.35).toFixed(3) + '&km=15';
  const get = async u => { const r = await fetch(u); await r.arrayBuffer(); return r.status; };
  await run('read_pins', users.slice(0, 10000), 500, () => get(B + '/pins?' + q()));
  await run('read_feed', users.slice(0, 5000), 300, t => fetch(B + '/feed?' + q(), { headers: H(t) }).then(async r => { await r.arrayBuffer(); return r.status; }));
  await run('read_hotspots', users.slice(0, 5000), 300, () => get(B + '/hotspots?' + q()));
  await run('read_surge', users.slice(0, 5000), 300, () => get(B + '/surge?' + q()));
  // sustained mixed: 60 s of reads + writes
  const end = Date.now() + 60000, mix = Array.from({ length: 60000 }, (_, i) => i);
  await run('sustained_mixed', mix.slice(0, 20000), 200, async i => { if (Date.now() > end) return 'skipped'; const t = users[i % users.length]; if (i % 5 === 0) { const r = await fetch(B + '/pins', { method: 'POST', headers: H(t), body: JSON.stringify({ category: 'pothole', lat: -33.9 + Math.random() * 0.1, lng: 18.5 + Math.random() * 0.1, tags: [] }) }); await r.text(); return r.status; } return get(B + '/pins?' + q()); });
  // abuse: one user hammering writes (rate limit must hold)
  await run('abuse_one_user', Array.from({ length: 200 }), 20, async () => { const r = await fetch(B + '/pins', { method: 'POST', headers: H(users[0]), body: JSON.stringify({ category: 'fire', lat: -33.9 + Math.random() * 0.2, lng: 18.5 + Math.random() * 0.2, tags: [] }) }); await r.text(); return r.status; });
  // bad input
  await run('bad_input', Array.from({ length: 300 }), 30, async () => { const r = await fetch(B + '/pins', { method: 'POST', headers: H(users[1]), body: '{bad' }); await r.text(); return r.status; });
  await run('no_auth', Array.from({ length: 300 }), 30, async () => { const r = await fetch(B + '/pins', { method: 'POST', headers: { 'content-type': 'application/json' }, body: '{}' }); await r.text(); return r.status; });
  console.log('DONE');
})();
