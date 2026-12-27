/* Spottaz shared UI: icons, brand mark, version. One place to bump the build. */
window.MP = (() => {
  VERSION = '0.18.212', BUILD = '238', LEGAL = '2026-12-12';
  const C = (x, y, r) => `<circle cx="${x}" cy="${y}" r="${r}"/>`;
  const P = {
    user: '<circle cx="12" cy="8" r="4"/><path d="M4 21c0-4 4-6 8-6s8 2 8 6"/>',
    headset: '<path d="M4 14v-2a8 8 0 0 1 16 0v2"/><rect x="2" y="14" width="5" height="6" rx="2"/><rect x="17" y="14" width="5" height="6" rx="2"/><path d="M20 20c0 1.6-2 2-5 2"/>',
    users: C(9, 8, 3.2) + C(17, 9, 2.6) + '<path d="M3 20v-1a5 5 0 0 1 5-5h2a5 5 0 0 1 5 5v1M16 14.2a4 4 0 0 1 5 3.8v1"/>',
    heart: '<path d="M20.8 5.6a5.5 5.5 0 0 0-7.8 0L12 6.7l-1-1.1a5.5 5.5 0 0 0-7.8 7.8L12 22l8.8-8.6a5.5 5.5 0 0 0 0-7.8z"/>',
    chev: '<path d="m9 18 6-6-6-6"/>',
    refresh: '<path d="M20.5 12a8.5 8.5 0 1 1-2.6-6.1"/><path d="M20.5 3.5v5h-5"/>',
    gear: C(12, 12, 3) + '<path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/>',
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
    radar: '<circle cx="12" cy="12" r="2"/><path d="M7.8 7.8a6 6 0 0 0 0 8.4M16.2 7.8a6 6 0 0 1 0 8.4M4.9 4.9a10 10 0 0 0 0 14.2M19.1 4.9a10 10 0 0 1 0 14.2"/>',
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
    clock: C(12, 12, 9) + '<path d="M12 7v5l3 2"/>',
    menu: '<path d="M4 7h16M4 12h16M4 17h16"/>',
    chat: '<path d="M21 12a8 8 0 0 1-11.6 7.1L4 20l1-4.6A8 8 0 1 1 21 12z"/>',
    sun: C(12, 12, 4) + '<path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>',
    cloud: '<path d="M7 18a4 4 0 0 1-.5-7.97A6 6 0 0 1 18 9.5a4.2 4.2 0 0 1-.5 8.5z"/>',
    phone: '<path d="M22 16.9v3a2 2 0 0 1-2.2 2 19.8 19.8 0 0 1-8.6-3.1 19.5 19.5 0 0 1-6-6A19.8 19.8 0 0 1 2.1 4.2 2 2 0 0 1 4.1 2h3a2 2 0 0 1 2 1.7c.1 1 .4 1.9.7 2.8a2 2 0 0 1-.5 2.1L8.1 9.9a16 16 0 0 0 6 6l1.3-1.3a2 2 0 0 1 2.1-.4c.9.3 1.8.6 2.8.7a2 2 0 0 1 1.7 2z"/>'
  };
  P.link = '<path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1"/><path d="M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1"/>';
  P.more = '<circle cx="5" cy="12" r="1.7"/><circle cx="12" cy="12" r="1.7"/><circle cx="19" cy="12" r="1.7"/>';
  P.share = C(18, 5, 3) + C(6, 12, 3) + C(18, 19, 3) + '<path d="m8.6 13.5 6.8 4M15.4 6.5l-6.8 4"/>';
  const ico = (n, s = 20) => `<svg width="${s}" height="${s}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${P[n] || ''}</svg>`;
  const el = (n, s = 20, cls = '') => { const e = document.createElement('span'); if (cls) e.className = cls; e.innerHTML = ico(n, s); return e; };

  // the flag, flat. viewBox picks which part of it you see.
  const flag = (vb, par) => `<svg viewBox="${vb}" preserveAspectRatio="${par || 'xMidYMid slice'}" width="100%" height="100%" aria-hidden="true">` +
    '<rect width="100" height="50" fill="#E03C31"/><rect y="50" width="100" height="50" fill="#001489"/>' +
    '<path d="M0 0L38 50H100M0 100L38 50" stroke="#fff" stroke-width="26" fill="none"/>' +
    '<path d="M0 0L38 50H100M0 100L38 50" stroke="#0A8A55" stroke-width="16" fill="none"/>' +
    '<path d="M0 14L31 50L0 86Z" fill="#FFB612"/><path d="M0 24L20 50L0 76Z" fill="#000"/></svg>';

  // logo: a pin inside a four-colour radius ring (Spottaz). Transparent, so it sits on white or on a white tile.
  const logo = () => '<svg viewBox="0 0 48 48" width="100%" height="100%" aria-hidden="true"><defs><radialGradient id="sg" cx=".34" cy=".28" r=".85"><stop offset="0" stop-color="#3FD28F"/><stop offset=".45" stop-color="#0A8A55"/><stop offset="1" stop-color="#065A38"/></radialGradient><radialGradient id="sy" cx=".34" cy=".28" r=".85"><stop offset="0" stop-color="#FFE08A"/><stop offset=".5" stop-color="#FFB612"/><stop offset="1" stop-color="#D98F00"/></radialGradient><filter id="ss" x="-30%" y="-30%" width="160%" height="170%"><feDropShadow dx="0" dy="1.6" stdDeviation="1.3" flood-color="#000" flood-opacity=".38"/></filter></defs><g filter="url(#ss)"><circle cx="21" cy="27" r="15" fill="url(#sg)"/><ellipse cx="15.5" cy="20.5" rx="5" ry="3.1" fill="#fff" opacity=".32" transform="rotate(-32 15.5 20.5)"/><circle cx="36" cy="11" r="5.5" fill="url(#sy)"/><ellipse cx="34.2" cy="9" rx="1.9" ry="1.2" fill="#fff" opacity=".5" transform="rotate(-32 34.2 9)"/></g></svg>';
  // Cape Town for the home hero: Devil's Peak, flat-topped Table Mountain with its cloud, Lion's Head and the city below
  const skyline = () => '<svg viewBox="0 0 400 110" preserveAspectRatio="xMidYMax meet" width="100%" height="100%" aria-hidden="true">' +
    '<defs><linearGradient id="tmA" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#3DBB86"/><stop offset="1" stop-color="#128A58"/></linearGradient></defs>' +
    '<path d="M0 110V94L40 72 60 46 72 38 84 47 98 60 110 42 121 32H288L299 37 309 60 322 67 336 51 346 46 358 55 376 73 400 85V110Z" fill="url(#tmA)"/>' +
    '<path d="M121 32H288L299 37 297 41H123Z" fill="#fff" opacity=".14"/>' +
    '<path d="M114 33C128 25 148 31 166 26S204 31 224 26 264 31 292 28L300 38C288 44 276 38 262 43S236 40 222 45 190 40 176 45 140 42 128 44 114 40 114 33Z" fill="#fff" opacity=".22"/>' +
    '<path d="M0 110V94C60 86 120 90 180 92S320 84 400 94V110Z" fill="#0B6E45"/>' +
    '<g fill="#05412B"><rect x="152" y="94" width="8" height="14"/><rect x="162" y="89" width="10" height="19"/><rect x="174" y="96" width="8" height="12"/><rect x="184" y="86" width="12" height="22"/><rect x="198" y="93" width="8" height="15"/><rect x="208" y="88" width="10" height="20"/><rect x="220" y="95" width="11" height="13"/><rect x="233" y="91" width="8" height="17"/></g>' +
    '<g fill="#FFD27A" opacity=".85"><rect x="187" y="91" width="2" height="2"/><rect x="191" y="97" width="2" height="2"/><rect x="165" y="94" width="2" height="2"/><rect x="211" y="93" width="2" height="2"/><rect x="223" y="99" width="2" height="2"/></g>' +
    '<path d="M0 104C60 99 130 104 200 102S340 98 400 104V110H0Z" fill="#04321F"/></svg>';
  const swoosh = () => '';
  const refOf = (prefix, id) => prefix + '-' + String(id).replace(/-/g, '').slice(0, 6).toUpperCase();
  // share sheet on phones, copy link elsewhere
  // share sheet: WhatsApp, Facebook, X, Telegram, copy link, and the phone's own share menu. Nothing is sent to us.
  const share = o => new Promise(done => {
    const msg = (o.text ? o.text + ' ' : '') + o.url, u = encodeURIComponent(o.url), t = encodeURIComponent(o.text || o.title || 'Spottaz');
    const old = document.getElementById('shs'); if (old) old.remove();
    const wrap = document.createElement('div'); wrap.id = 'shs'; wrap.setAttribute('role', 'dialog'); wrap.setAttribute('aria-label', 'Share');
    const fin = r => { wrap.remove(); done(r); };
    const open = href => { window.open(href, '_blank', 'noopener'); fin('shared'); };
    const opts = [
      ['WhatsApp', '#25D366', ico('chat', 26), () => open('https://wa.me/?text=' + encodeURIComponent(msg))],
      ['Facebook', '#1877F2', '<b class="shl">f</b>', () => open('https://www.facebook.com/sharer/sharer.php?u=' + u + '&quote=' + t)],
      ['X', '#111', '<b class="shl">X</b>', () => open('https://twitter.com/intent/tweet?text=' + t + '&url=' + u)],
      ['Telegram', '#229ED9', ico('share', 24), () => open('https://t.me/share/url?url=' + u + '&text=' + t)],
      ['Copy link', '#6b7a83', ico('link', 24), async () => { try { await navigator.clipboard.writeText(o.url); } catch (_) {} const l = wrap.querySelector('[data-k="Copy link"] span'); if (l) l.textContent = 'Copied'; setTimeout(() => fin('copied'), 700); }]
    ];
    if (navigator.share) opts.push(['More', '#30363B', ico('more', 24), async () => { try { await navigator.share(o); fin('shared'); } catch (e) { if (!e || e.name !== 'AbortError') fin('fail'); } }]);
    const bd = document.createElement('div'); bd.className = 'shb'; bd.onclick = () => fin('cancel');
    const p = document.createElement('div'); p.className = 'shp';
    const h3 = document.createElement('h3'); h3.textContent = 'Share'; const sm = document.createElement('small'); sm.textContent = (o.text || o.title || '').slice(0, 90); p.append(h3, sm);
    const g = document.createElement('div'); g.className = 'shg';
    opts.forEach(([n, c, i, fn]) => { const b = document.createElement('button'); b.type = 'button'; b.dataset.k = n; const ic = document.createElement('i'); ic.style.background = c; ic.innerHTML = i; const s = document.createElement('span'); s.textContent = n; b.append(ic, s); b.onclick = fn; g.append(b); });
    const x = document.createElement('button'); x.type = 'button'; x.className = 'btn sec shx'; x.textContent = 'Close'; x.onclick = () => fin('cancel');
    p.append(g, x); wrap.append(bd, p); document.body.append(wrap);
  });

  // shared chrome: bottom bar on every page, Help and More sheets
  const $ = q => document.querySelector(q);
  function setActive(name) {
    document.querySelectorAll('.dock [data-pg]').forEach(a => a.classList.toggle('on', a.dataset.pg === name));
    // one South African flag colour per page: the header stripe matches the colour above the active tab
    const a = document.querySelector('.dock .on') || document.querySelector('.dock #moreBtn');
    const SUB = { support: '#2F54EB', weather: '#FFB612' }; // pages that sit under More but still get their own flag colour
    let c = SUB[name] || (a && getComputedStyle(a).getPropertyValue('--ac').trim());
    if (c) document.documentElement.style.setProperty('--pg', c);
  }
  function mountChrome(o) {
    o = o || {};
    try { sessionStorage.setItem('mp_pg', String((+sessionStorage.getItem('mp_pg') || 0) + 1)); } catch (_) {}
    document.querySelectorAll('[data-back]').forEach(a => { a.onclick = e => { let n = 0; try { n = +sessionStorage.getItem('mp_pg') || 0; } catch (_) {} if (n > 1 && history.length > 1) { e.preventDefault(); history.back(); } }; });
    const pg = (id, href, ic, key, label) => `<a href="${href}" data-pg="${id}"><span>${ico(ic, 24)}</span><span data-i="${key}">${label}</span></a>`;
    const tmp = document.createElement('div');
    tmp.innerHTML =
      '<nav class="dock" aria-label="Main">' +
        pg('home', './#home', 'house', 'dHome', 'Home') + pg('map', '/map', 'map', 'mapLink', 'Map') +
        pg('feed', '/map#feed', 'chat', 'dChat', 'Chat') + pg('report', './#report', 'shield', 'dReport', 'Report') +
        `<button id="moreBtn" type="button" aria-label="Settings"><span>${ico('gear', 24)}</span><span>Settings</span></button></nav>` +
      '<div class="sheet" id="helpSheet" hidden><h3 data-i="helpTitle">Need help right now?</h3><div id="emerg"></div>' +
        '<p class="note" data-i="helpNote">Spottaz is not an emergency service and nobody watches it live. If someone is in danger, call.</p>' +
        '<button class="btn sec" id="helpClose" type="button" data-i="close">Close</button></div>' +
      '<div class="sheet" id="moreSheet" hidden><a class="mhero" href="/map#me"><span class="mav" id="mAv">🦉</span><div class="mht"><b id="mName">Your Spottaz</b><small id="mLvl">Neighbour</small><span class="mbw"><i id="mBar"></i></span><small class="mnx" id="mNx"></small></div><span class="mgo" aria-hidden="true">›</span></a><div class="mgrid">' +
        `<a class="mt help" href="./#support"><i>${ico('headset', 26)}</i><span>Get help<small>Hotlines and emergency numbers</small></span><b class="chv">${ico('chev', 18)}</b></a>` +
        `<a class="mt" href="/map#me:inbox"><i>${ico('bell', 26)}</i><span>Inbox</span><b class="mbadge" id="mUnread" hidden></b></a>` +
        `<a class="mt" href="/map#me"><i>${ico('user', 26)}</i><span>Profile</span></a>` +
        `<a class="mt" href="/map#saved"><i>${ico('locate', 26)}</i><span>Saved places</span></a>` +
        `<a class="mt" href="/map#trends"><i>${ico('map', 26)}</i><span>Stats</span></a>` +
        `<a class="mt" href="/support"><i>${ico('heart', 26)}</i><span>Support us</span></a>` +
        `<button class="mt" id="mShare" type="button"><i>${ico('share', 26)}</i><span id="mShareLbl" data-i="share">Share</span></button></div>` +
      '<div class="menu"><h4 class="mh">Preferences</h4><div class="mcard">' +
(o.lang ? `<label class="mrow"><span class="mi">${ico('globe', 22)}</span><span data-i="langLbl">Language</span><select id="lang" aria-label="Language"><option value="en">English</option><option value="zu">isiZulu</option><option value="xh">isiXhosa</option><option value="af">Afrikaans</option><option value="st">Sesotho</option></select></label>` : '') +
        (o.size ? `<div class="mrow"><span class="mi">${ico('type', 22)}</span><span data-i="textSize">Text size</span><span class="seg"><button type="button" data-sz="0" aria-label="Normal text">A</button><button type="button" data-sz="1" class="big" aria-label="Large text">A</button></span></div>` : '') +
        `<div class="mrow"><span class="mi">${ico('sun', 22)}</span><span data-i="thTheme">Appearance</span><span class="seg" id="thSeg"><button type="button" data-th="auto" data-i="thAuto">Auto</button><button type="button" data-th="light" data-i="thLight">Light</button><button type="button" data-th="dark" data-i="thDark">Dark</button></span></div>` +
        '</div><h4 class="mh">Help and legal</h4><div class="mcard">' +
        `<a class="mrow" href="/legal"><span class="mi">${ico('doc', 22)}</span><span data-i="lLegal">Legal and privacy</span><span class="chv">${ico('chev', 18)}</span></a>` +
        '</div>' +
      '</div><p class="ver" data-ver></p><button class="btn sec" id="moreClose" type="button" data-i="close">Close</button></div>';
    while (tmp.firstChild) document.body.append(tmp.firstChild);
    const open = id => { ['helpSheet', 'moreSheet'].forEach(x => { $('#' + x).hidden = x !== id; }); };
    const shut = () => { $('#helpSheet').hidden = true; if (!document.body.classList.contains('setpg')) $('#moreSheet').hidden = true; };
    const openMore = () => { open('moreSheet'); try { const t = localStorage.getItem('mp_token'); if (t) fetch('/api/map/me', { headers: { authorization: 'Bearer ' + t }, credentials: 'omit', referrerPolicy: 'no-referrer' }).then(r => r.ok ? r.json() : null).then(d => { const b = document.getElementById('mUnread'); if (b && d && d.unread) { b.textContent = d.unread; b.hidden = false; } if (d) { const n = document.getElementById('mName'), l = document.getElementById('mLvl'), a = document.getElementById('mAv'); const nm = d.pseudonym; if (n && nm) n.textContent = nm; if (a) a.textContent = d.avatar ? String(d.avatar).split('|')[0] : ['🦉', '🐆', '🦁'][Math.max(0, Math.min(2, (d.level || 1) - 1))]; if (l && (d.name || d.pts != null)) l.textContent = [d.name, d.pts != null ? d.pts + ' pts' : ''].filter(Boolean).join(' · '); const br = document.getElementById('mBar'), nx = document.getElementById('mNx'); if (br && d.pts != null) { br.style.width = d.next ? Math.max(6, Math.min(100, Math.round(100 * (d.pts - d.from) / (d.next - d.from)))) + '%' : '100%'; if (nx) nx.textContent = d.next ? (d.next - d.pts) + ' pts to the next level' : 'Top level reached'; } } }).catch(() => {}); } catch (_) {} };
    const SETPG = o.page === 'settings'; window.MP = window.MP || {}; MP.openMore = openMore;
    $('#moreBtn').onclick = () => { if (SETPG) return; location.href = '/settings'; };
    if (SETPG) { document.body.classList.add('setpg'); $('#moreBtn').classList.add('on'); openMore(); }
    $('#moreClose').onclick = shut; $('#helpClose').onclick = shut;
    const hb = $('#helpBtn'); if (hb) hb.onclick = () => open('helpSheet');
    document.addEventListener('keydown', e => { if (e.key === 'Escape') shut(); });
    document.addEventListener('pointerdown', e => { const m = $('#moreSheet'), hp = $('#helpSheet'); if ((m.hidden && hp.hidden) || e.target.closest('.sheet,#moreBtn,#helpBtn,.dock')) return; shut(); }, true);
    $('#mShare').onclick = async () => {
      const r = await share({ title: 'Spottaz', text: 'Your street, spotted. Live neighbourhood alerts, potholes and safer trips.', url: 'https://spottaz.com/' });
      if (r === 'copied') { const l = $('#mShareLbl'), was = l.textContent; l.textContent = 'Link copied'; setTimeout(() => { l.textContent = was; }, 1800); }
    };
    const th = () => { const m = window.MPTheme ? MPTheme.get() : 'auto'; document.querySelectorAll('#thSeg button').forEach(b => b.classList.toggle('on', b.dataset.th === m)); };
    document.querySelectorAll('#thSeg button').forEach(b => { b.onclick = () => { if (window.MPTheme) MPTheme.set(b.dataset.th); th(); }; });
    th();
    if (o.size) {
      const apply = v => { document.documentElement.classList.toggle('lg', v === '1'); document.querySelectorAll('.seg:not(#thSeg) button').forEach(b => b.classList.toggle('on', b.dataset.sz === v)); };
      let v = '0'; try { v = localStorage.getItem('mp_size') || '0'; } catch (_) {}
      apply(v);
      document.querySelectorAll('.seg:not(#thSeg) button').forEach(b => { b.onclick = () => { apply(b.dataset.sz); try { localStorage.setItem('mp_size', b.dataset.sz); } catch (_) {} }; });
    }
    setActive(o.page);
  }
  function fill(root) {
    (root || document).querySelectorAll('[data-ico]').forEach(e => { e.innerHTML = ico(e.dataset.ico, +e.dataset.size || 22); });
    (root || document).querySelectorAll('[data-mark]').forEach(e => { e.innerHTML = logo(); });
    (root || document).querySelectorAll('[data-sky]').forEach(e => { e.innerHTML = skyline(); });
    (root || document).querySelectorAll('[data-swoosh]').forEach(e => { e.innerHTML = swoosh(); });
    (root || document).querySelectorAll('[data-band]').forEach(e => { e.innerHTML = flag('0 30 100 40', 'xMinYMid slice'); });
    (root || document).querySelectorAll('[data-ver]').forEach(e => { e.textContent = 'Version ' + VERSION + ', build ' + BUILD + ' · © 2026 Spottaz. All rights reserved.'; });
  }

  /* Driving guard: no reports from a moving vehicle. Speed comes from the phone's GPS while a page is open; nothing about it is stored or sent. */
  const guard = (() => {
    const TH = 20, STALE = 90000; let wid = null, last = null, kmh = 0, at = 0, fast = 0, slow = 0, mov = false, ov = null;
    const rad = x => x * Math.PI / 180, dist = (a, b, c, d) => { const dl = rad(c - a), dg = rad(d - b), q = Math.sin(dl / 2) ** 2 + Math.cos(rad(a)) * Math.cos(rad(c)) * Math.sin(dg / 2) ** 2; return 12742000 * Math.asin(Math.sqrt(q)); };
    const T = s => (window.MPI && MPI.tr) ? MPI.tr(s) : s;
    function hide() { if (ov) { ov.remove(); ov = null; } }
    function feed(pos) {
      const c = pos.coords, now = pos.timestamp || Date.now(); let v = c.speed != null && c.speed >= 0 ? c.speed * 3.6 : null;
      if (v == null && last && now - last.t >= 1500 && now - last.t <= 40000 && c.accuracy != null && c.accuracy <= 80) { const d = dist(last.la, last.ln, c.latitude, c.longitude); if (d > Math.max(c.accuracy, 15)) v = d / ((now - last.t) / 1000) * 3.6; else v = 0; }
      if (!last || now - last.t >= 1500) last = { la: c.latitude, ln: c.longitude, t: now };
      if (v == null || !isFinite(v)) return;
      kmh = v; at = Date.now();
      if (v >= TH) { fast++; slow = 0; } else if (v < 8) { slow++; fast = 0; }
      if (fast >= 2 || v >= 40) mov = true; else if (slow >= 2) mov = false;
      if (ov && !mov) hide();
    }
    function start() { if (wid != null || !navigator.geolocation || document.hidden) return; try { wid = navigator.geolocation.watchPosition(feed, () => {}, { enableHighAccuracy: true, maximumAge: 2000, timeout: 20000 }); } catch (_) {} }
    function stop() { if (wid != null) { try { navigator.geolocation.clearWatch(wid); } catch (_) {} wid = null; } }
    let want = false; document.addEventListener('visibilitychange', () => { if (!want) return; document.hidden ? stop() : start(); });
    const passenger = () => { try { return Date.now() < (+sessionStorage.getItem('mp_pass') || 0); } catch (_) { return false; } };
    const moving = () => mov && Date.now() - at < STALE;
    function show(ok, o) {
      hide(); ov = document.createElement('div'); ov.className = 'dgo'; ov.setAttribute('role', 'alertdialog'); ov.setAttribute('aria-modal', 'true');
      ov.innerHTML = '<div class="dgc"><img src="vendor/emoji/traffic.svg" alt="" width="64" height="64"><h2></h2><p></p><button type="button" class="dgp"></button><button type="button" class="dgs"></button></div>';
      ov.querySelector('h2').textContent = T("Don't report while driving");
      ov.querySelector('p').textContent = T('You seem to be moving at') + ' ' + Math.round(kmh) + ' km/h. ' + T('Pull over where it is safe, or ask a passenger to report. It can wait.');
      const P = ov.querySelector('.dgp'), S = ov.querySelector('.dgs'); P.textContent = T("OK, I'll wait"); S.textContent = T("I'm a passenger");
      P.onclick = () => { hide(); o.cancel && o.cancel(); };
      S.onclick = () => { try { sessionStorage.setItem('mp_pass', String(Date.now() + 20 * 60000)); } catch (_) {} hide(); ok(); };
      document.body.append(ov); P.focus();
    }
    function run(ok, o) {
      want = true; start();
      const go = () => (moving() && !passenger()) ? show(ok, o) : ok();
      if (at && Date.now() - at < 20000) return go();
      let n = 0; const iv = setInterval(() => { n++; if ((at && Date.now() - at < 20000) || n > 9) { clearInterval(iv); go(); } }, 200);
    }
    // o.quiet: never trigger a location prompt (used on the anonymous tip pages); the check only runs if location is already allowed
    function check(ok, o) {
      o = o || {};
      if (!o.quiet || !navigator.permissions || !navigator.permissions.query) return run(ok, o);
      navigator.permissions.query({ name: 'geolocation' }).then(r => r.state === 'granted' ? run(ok, o) : ok(), () => ok());
    }
    return { start() { want = true; start(); }, stop() { want = false; stop(); }, feed, check, moving, passenger, kmh: () => kmh };
  })();
  return { VERSION, BUILD, LEGAL, guard, ico, el, flag, logo, skyline, refOf, share, fill, mountChrome, setActive };
})();
