/* test data shared by the map and the home page (only used when Test data is on) */
(function(){
const DEMO = [['crash', -33.965, 18.59, 12], ['stoning', -33.956, 18.565, 8], ['stoning', -33.925, 18.70, 20], ['roadblock', -33.978, 18.562, 35], ['fire', -33.95, 18.378, 25], ['robbery', -33.963, 18.403, 90], ['hazard', -34.072, 18.356, 60], ['flood', -33.915, 18.386, 45], ['break_in', -34.05, 18.62, 300], ['break_in', -34.052, 18.624, 180], ['break_in', -34.048, 18.617, 100], ['lights_out', -33.90, 18.63, 50], ['lights_out', -33.925, 18.424, 15], ['suspicious', -34.0, 18.58, 70],
  ['riot', -34.03, 18.64, 25], ['riot', -34.034, 18.646, 40], ['riot', -33.99, 18.50, 15], ['storm', -33.92, 18.44, 30], ['storm', -33.96, 18.68, 55], ['storm', -34.1, 18.47, 20], ['flood', -33.99, 18.53, 35], ['flood', -33.994, 18.536, 50]];
const TEST_W = ['break_in', 'break_in', 'break_in', 'robbery', 'robbery', 'hijacking', 'suspicious', 'suspicious', 'suspicious', 'crash', 'crash', 'traffic', 'traffic', 'traffic', 'pothole', 'pothole', 'stalled', 'stalled', 'animals', 'hazard', 'hazard', 'roadworks', 'lights_out', 'lights_out', 'outage', 'outage', 'fire', 'flood', 'stoning', 'roadblock', 'gbv_response', 'riot', 'storm', 'storm'];
function rng(seed) { return () => { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
function testCloud(la, ln, rkm, n, seed) {
  const r = rng(seed), out = [], cl = [];
  for (let i = 0; i < n; i++) {
    const a = r() * 6.2832, d = Math.sqrt(r()) * rkm, k = TEST_W[Math.floor(r() * TEST_W.length)];
    let y = la + d * Math.sin(a) / 111, x = ln + d * Math.cos(a) / (111 * Math.cos(la * Math.PI / 180));
    if (cl.length && r() < 0.28) { const c = cl[Math.floor(r() * cl.length)]; y = c[0] + (r() - .5) * 0.006; x = c[1] + (r() - .5) * 0.006; } else cl.push([y, x]);
    out.push([k, +y.toFixed(5), +x.toFixed(5), Math.round(2 + r() * r() * 420)]);
  }
  return out;
}

const here=null;
const demoPins = () => {
  const c = window.__tc || { lat: -33.93, lng: 18.55 }, key = Math.round(c.lat * 20) + 'x' + Math.round((c.lng) * 20);
  if (demoPins.k !== key) { demoPins.k = key; demoPins.rows = DEMO.concat(testCloud(c.lat, c.lng, 9, 70, Math.round(c.lat * 2000) ^ Math.round(c.lng * 2000)), testCloud(c.lat, c.lng, 0.45, 9, 31), testCloud(-33.93, 18.55, 32, 90, 7)); }
  const now = Date.now();
  return demoPins.rows.map(([k, la, ln, m], i) => ({ id: 'test' + i, category: k, lat: la, lng: ln, tags: i % 5 === 0 ? ['ongoing'] : [], note: null, created_at: now - m * 60000, expires_at: now + 36e5, media: 0, confirms: i % 7 === 0 ? 2 : 0, gone: 0, confirmed: i % 7 === 0, mine: false, my_vote: null, sample: true, testData: true }));
};

window.MPT = { pins: (la, ln) => { window.__tc = { lat: la, lng: ln }; return demoPins(); } };
})();
