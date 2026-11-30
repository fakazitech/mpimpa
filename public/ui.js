/* Haibo shared UI: icons, brand mark, version. One place to bump the build. */
window.MP = (() => {
  const VERSION = '0.12.0', BUILD = '014', LEGAL = '2026-11-29';
  const C = (x, y, r) => `<circle cx="${x}" cy="${y}" r="${r}"/>`;
  const P = {
    pill: '<path d="M10.5 20.5a4.95 4.95 0 0 1-7-7l10-10a4.95 4.95 0 0 1 7 7z"/><path d="m8.5 8.5 7 7"/>',
    link: '<path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71"/><path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71"/>',
    doc: '<path d="M14.5 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7.5z"/><path d="M14 2v6h6M9 13h6M9 17h6"/>',
    shield: '<path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/>',
    landmark: '<path d="M3 22h18M6 18v-7M10 18v-7M14 18v-7M18 18v-7M12 2 3 7v2h18V7z"/>',
    building: '<path d="M5 21V4a1 1 0 0 1 1-1h8a1 1 0 0 1 1 1v17"/><path d="M15 9h3a1 1 0 0 1 1 1v11M3 21h18M9 7h2M9 11h2M9 15h2"/>',
    car: '<path d="M19 17h2c.6 0 1-.4 1-1v-3c0-.9-.7-1.7-1.5-1.9C18.7 10.6 16 10 16 10s-1.3-1.4-2.2-2.3c-.5-.4-1.1-.7-1.8-.7H5c-.6 0-1.1.4-1.4.9l-1.4 2.9A3.7 3.7 0 0 0 2 12v4c0 .6.4 1 1 1h2"/>' + C(7, 17, 2) + '<path d="M9 17h6"/>' + C(17, 17, 2),
    alert8: '<path d="M7.86 2h8.28L22 7.86v8.28L16.14 22H7.86L2 16.14V7.86z"/><path d="M12 8v4M12 16h.01"/>',
    book: '<path d="M2 4h6a4 4 0 0 1 4 4v13a3 3 0 0 0-3-3H2z"/><path d="M22 4h-6a4 4 0 0 0-4 4v13a3 3 0 0 1 3-3h7z"/>',
    eyeoff: '<path d="M9.88 9.88a3 3 0 1 0 4.24 4.24"/><path d="M10.73 5.08A10.43 10.43 0 0 1 12 5c7 0 10 7 10 7a13.16 13.16 0 0 1-1.67 2.68M6.61 6.61A13.52 13.52 0 0 0 2 12s3 7 10 7a9.74 9.74 0 0 0 5.39-1.61M2 2l20 20"/>',
    bag: '<path d="M6 2 3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4z"/><path d="M3 6h18"/><path d="M16 10a4 4 0 0 1-8 0"/>',
    help: C(12, 12, 10) + '<path d="M9.1 9a3 3 0 0 1 5.8 1c0 2-3 3-3 3M12 17h.01"/>',
    house: '<path d="M3 11l9-8 9 8"/><path d="M5 10v10h14V10"/><path d="M10 20v-5h4v5"/>',
    siren: '<path d="M7 18v-6a5 5 0 1 1 10 0v6"/><path d="M5 21a1 1 0 0 1 1-1h12a1 1 0 0 1 1 1zM21 12h1M2 12h1M12 2v1M4.9 4.9l.7.7M19.1 4.9l-.7.7"/>',
    eye: '<path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z"/>' + C(12, 12, 3),
    warn: '<path d="M10.3 3.9 1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0z"/><path d="M12 9v4M12 17h.01"/>',
    zap: '<path d="M13 2 3 14h9l-1 8 10-12h-9z"/>',
    noentry: C(12, 12, 10) + '<path d="M6 12h12"/>',
    flame: '<path d="M8.5 14.5A2.5 2.5 0 0 0 11 12c0-1.38-.5-2-1-3-1.07-2.14-.22-4.05 2-6 .5 2.5 2 4.9 4 6.5 2 1.6 3 3.5 3 5.5a7 7 0 1 1-14 0c0-1.15.43-2.29 1-3a2.5 2.5 0 0 0 2.5 2.5z"/>',
    close: '<path d="M18 6 6 18M6 6l12 12"/>',
    dots: C(5, 12, 1.3) + C(12, 12, 1.3) + C(19, 12, 1.3),
    globe: C(12, 12, 10) + '<path d="M2 12h20M12 2a15 15 0 0 1 0 20M12 2a15 15 0 0 0 0 20"/>',
    type: '<path d="M4 7V4h16v3M9 20h6M12 4v16"/>',
    map: '<path d="M9 3 3 5v16l6-2 6 2 6-2V3l-6 2z"/><path d="M9 3v16M15 5v16"/>',
    edit: '<path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z"/>',
    wrench: '<path d="M14.7 6.3a4 4 0 0 0-5.4 5.1L3 17.7 6.3 21l6.3-6.3a4 4 0 0 0 5.1-5.4l-2.6 2.6-2.4-.6-.6-2.4z"/>',
    pothole: '<ellipse cx="12" cy="15" rx="8" ry="4"/><path d="M4 9h5M15 9h5M12 5v3"/>',
    paw: C(6.5, 10, 1.7) + C(10.5, 6, 1.7) + C(15.5, 6, 1.7) + C(19, 10, 1.7) + '<path d="M7.5 18c0-2.6 2-4.5 4.5-4.5s4.5 1.9 4.5 4.5c0 1.6-1.8 2-4.5 2s-4.5-.4-4.5-2z"/>',
    drop: '<path d="M12 3s6 6.5 6 11a6 6 0 0 1-12 0c0-4.5 6-11 6-11z"/>',
    cone: '<path d="M12 3 7 19h10z"/><path d="M4 21h16M9 12h6"/>',
    signal: '<rect x="8" y="2" width="8" height="20" rx="3"/>' + C(12, 7, 1.2) + C(12, 12, 1.2) + C(12, 17, 1.2),
    burst: '<path d="M12 2v4M5 5l3 3M19 5l-3 3M2 13h4M18 13h4"/>' + C(12, 15, 4),
    nav: '<path d="m3 11 18-8-8 18-2-8z"/>',
    filter: '<path d="M3 5h18l-7 8v6l-4 2v-8z"/>',
    layers: '<path d="m12 3 9 5-9 5-9-5z"/><path d="m3 13 9 5 9-5"/>',
    search: C(11, 11, 7) + '<path d="m21 21-4.3-4.3"/>',
    back: '<path d="m15 18-6-6 6-6"/>',
    bell: '<path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9"/><path d="M10.3 21a1.94 1.94 0 0 0 3.4 0"/>',
    locate: C(12, 12, 3) + '<path d="M12 2v4M12 18v4M2 12h4M18 12h4"/>',
    check: '<path d="M20 6 9 17l-5-5"/>',
    plus: '<path d="M12 5v14M5 12h14"/>',
    phone: '<path d="M22 16.9v3a2 2 0 0 1-2.2 2 19.8 19.8 0 0 1-8.6-3.1 19.5 19.5 0 0 1-6-6A19.8 19.8 0 0 1 2.1 4.2 2 2 0 0 1 4.1 2h3a2 2 0 0 1 2 1.7c.1 1 .4 1.9.7 2.8a2 2 0 0 1-.5 2.1L8.1 9.9a16 16 0 0 0 6 6l1.3-1.3a2 2 0 0 1 2.1-.4c.9.3 1.8.6 2.8.7a2 2 0 0 1 1.7 2z"/>'
  };
  P.share = C(18, 5, 3) + C(6, 12, 3) + C(18, 19, 3) + '<path d="m8.6 13.5 6.8 4M15.4 6.5l-6.8 4"/>';
  const ico = (n, s = 20) => `<svg width="${s}" height="${s}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${P[n] || ''}</svg>`;
  const el = (n, s = 20, cls = '') => { const e = document.createElement('span'); if (cls) e.className = cls; e.innerHTML = ico(n, s); return e; };

  // the flag, flat. viewBox picks which part of it you see.
  const flag = (vb, par) => `<svg viewBox="${vb}" preserveAspectRatio="${par || 'xMidYMid slice'}" width="100%" height="100%" aria-hidden="true">` +
    '<rect width="100" height="50" fill="#E03C31"/><rect y="50" width="100" height="50" fill="#001489"/>' +
    '<path d="M0 0L38 50H100M0 100L38 50" stroke="#fff" stroke-width="26" fill="none"/>' +
    '<path d="M0 0L38 50H100M0 100L38 50" stroke="#007A4D" stroke-width="16" fill="none"/>' +
    '<path d="M0 14L31 50L0 86Z" fill="#FFB612"/><path d="M0 24L20 50L0 76Z" fill="#000"/></svg>';

  // logo: a person inside a location pin, with the four South African colours as a tiny trim. Charcoal on white.
  const logo = () => '<svg viewBox="0 0 100 100" width="100%" height="100%" aria-hidden="true"><rect width="100" height="100" fill="#fff"/>' +
    '<path d="M50 12C36 12 25 23 25 37c0 19 25 42 25 42s25-23 25-42C75 23 64 12 50 12z" fill="none" stroke="#30363B" stroke-width="7" stroke-linejoin="round"/>' +
    '<circle cx="50" cy="35" r="7.5" fill="#30363B"/><path d="M37 56a13 11 0 0 1 26 0" fill="none" stroke="#30363B" stroke-width="6" stroke-linecap="round"/>' +
    '<g stroke-width="4.5" stroke-linecap="round"><path d="M28 91h9" stroke="#007A4D"/><path d="M40 91h9" stroke="#FFB612"/><path d="M52 91h9" stroke="#E03C31"/><path d="M64 91h9" stroke="#2F54EB"/></g></svg>';
  const refOf = (prefix, id) => prefix + '-' + String(id).replace(/-/g, '').slice(0, 6).toUpperCase();
  // share sheet on phones, copy link elsewhere
  const share = async o => {
    try {
      if (navigator.share) { await navigator.share(o); return 'shared'; }
      await navigator.clipboard.writeText(o.url); return 'copied';
    } catch (e) { return e && e.name === 'AbortError' ? 'cancel' : 'fail'; }
  };

  // shared chrome: bottom bar on every page, Help and More sheets
  const $ = q => document.querySelector(q);
  function setActive(name) { document.querySelectorAll('.dock [data-pg]').forEach(a => a.classList.toggle('on', a.dataset.pg === name)); }
  function mountChrome(o) {
    o = o || {};
    const pg = (id, href, ic, key, label) => `<a href="${href}" data-pg="${id}"><span>${ico(ic, 24)}</span><span data-i="${key}">${label}</span></a>`;
    const tmp = document.createElement('div');
    tmp.innerHTML =
      '<nav class="dock" aria-label="Main">' +
        pg('home', './#home', 'house', 'dHome', 'Home') + pg('map', 'map.html', 'map', 'mapLink', 'Map') +
        `<a class="post" href="map.html#post" data-pg="post" aria-label="Post an alert"><span>${ico('plus', 26)}</span><span data-i="dPost">Post</span></a>` +
        pg('report', './#report', 'phone', 'dHotline', 'Hotline') +
        `<button id="moreBtn" type="button"><span>${ico('dots', 24)}</span><span data-i="dMore">More</span></button></nav>` +
      '<div class="sheet" id="helpSheet" hidden><h3 data-i="helpTitle">Need help right now?</h3><div id="emerg"></div>' +
        '<p class="note" data-i="helpNote">Haibo is not an emergency service and nobody watches it live. If someone is in danger, call.</p>' +
        '<button class="btn sec" id="helpClose" type="button" data-i="close">Close</button></div>' +
      '<div class="sheet" id="moreSheet" hidden><h3 data-i="dMore">More</h3><div class="menu">' +
        (o.lang ? `<label class="mrow"><span class="mi">${ico('globe', 22)}</span><span data-i="langLbl">Language</span><select id="lang" aria-label="Language"><option value="en">English</option><option value="zu">isiZulu</option><option value="xh">isiXhosa</option><option value="af">Afrikaans</option><option value="st">Sesotho</option></select></label>` : '') +
        (o.size ? `<div class="mrow"><span class="mi">${ico('type', 22)}</span><span data-i="textSize">Text size</span><span class="seg"><button type="button" data-sz="0" aria-label="Normal text">A</button><button type="button" data-sz="1" class="big" aria-label="Large text">A</button></span></div>` : '') +
        `<button class="mrow" id="mShare" type="button"><span class="mi">${ico('share', 22)}</span><span id="mShareLbl" data-i="share">Share Haibo</span></button>` +
        `<a class="mrow" href="plans.html"><span class="mi">${ico('bag', 22)}</span><span data-i="lPlans">Plans and pricing</span></a>` +
        `<a class="mrow" href="legal.html"><span class="mi">${ico('doc', 22)}</span><span data-i="lLegal">Legal and privacy</span></a>` +
      '</div><p class="ver" data-ver></p><button class="btn sec" id="moreClose" type="button" data-i="close">Close</button></div>';
    while (tmp.firstChild) document.body.append(tmp.firstChild);
    const open = id => { ['helpSheet', 'moreSheet'].forEach(x => { $('#' + x).hidden = x !== id; }); };
    const shut = () => { $('#helpSheet').hidden = true; $('#moreSheet').hidden = true; };
    $('#moreBtn').onclick = () => open('moreSheet');
    $('#moreClose').onclick = shut; $('#helpClose').onclick = shut;
    const hb = $('#helpBtn'); if (hb) hb.onclick = () => open('helpSheet');
    document.addEventListener('keydown', e => { if (e.key === 'Escape') shut(); });
    $('#mShare').onclick = async () => {
      const r = await share({ title: 'Haibo', text: 'Heads up, Mzansi.', url: location.origin + '/' });
      if (r === 'copied') { const l = $('#mShareLbl'), was = l.textContent; l.textContent = 'Link copied'; setTimeout(() => { l.textContent = was; }, 1800); }
    };
    if (o.size) {
      const apply = v => { document.documentElement.classList.toggle('lg', v === '1'); document.querySelectorAll('.seg button').forEach(b => b.classList.toggle('on', b.dataset.sz === v)); };
      let v = '0'; try { v = localStorage.getItem('mp_size') || '0'; } catch (_) {}
      apply(v);
      document.querySelectorAll('.seg button').forEach(b => { b.onclick = () => { apply(b.dataset.sz); try { localStorage.setItem('mp_size', b.dataset.sz); } catch (_) {} }; });
    }
    setActive(o.page);
  }
  function fill(root) {
    (root || document).querySelectorAll('[data-ico]').forEach(e => { e.innerHTML = ico(e.dataset.ico, +e.dataset.size || 22); });
    (root || document).querySelectorAll('[data-mark]').forEach(e => { e.innerHTML = logo(); });
    (root || document).querySelectorAll('[data-band]').forEach(e => { e.innerHTML = flag('0 30 100 40', 'xMinYMid slice'); });
    (root || document).querySelectorAll('[data-ver]').forEach(e => { e.textContent = 'Version ' + VERSION + ', build ' + BUILD; });
  }
  return { VERSION, BUILD, LEGAL, ico, el, flag, logo, refOf, share, fill, mountChrome, setActive };
})();
