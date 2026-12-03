/* Siza theme: Auto (follows the phone), Light or Dark. Runs before first paint. */
(function () {
  var k = 'mp_theme', d = document.documentElement, mq = window.matchMedia && matchMedia('(prefers-color-scheme: dark)');
  function get() { try { return localStorage.getItem(k) || 'auto'; } catch (e) { return 'auto'; } }
  function apply() {
    var m = get(), dark = m === 'dark' || (m === 'auto' && !!(mq && mq.matches));
    d.setAttribute('data-theme', dark ? 'dark' : 'light'); d.setAttribute('data-theme-mode', m);
    var t = document.querySelector('meta[name=theme-color]'); if (t) t.setAttribute('content', dark ? '#1A1F25' : '#30363B');
    try { window.dispatchEvent(new Event('themechange')); } catch (e) {}
  }
  window.MPTheme = { get: get, dark: function () { return d.getAttribute('data-theme') === 'dark'; }, set: function (m) { try { localStorage.setItem(k, m); } catch (e) {} apply(); } };
  apply();
  if (mq) { if (mq.addEventListener) mq.addEventListener('change', apply); else if (mq.addListener) mq.addListener(apply); }
})();
