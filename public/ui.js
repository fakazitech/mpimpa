/* Spotta shared UI: icons, brand mark, version. One place to bump the build. */
window.MP = (() => {
  VERSION = '0.18.130', BUILD = '157', LEGAL = '2026-12-12';
  const C = (x, y, r) => `<circle cx="${x}" cy="${y}" r="${r}"/>`;
  const P = {
    user: '<circle cx="12" cy="8" r="4"/><path d="M4 21c0-4 4-6 8-6s8 2 8 6"/>',
    headset: '<path d="M4 14v-2a8 8 0 0 1 16 0v2"/><rect x="2" y="14" width="5" height="6" rx="2"/><rect x="17" y="14" width="5" height="6" rx="2"/><path d="M20 20c0 1.6-2 2-5 2"/>',
    users: C(9, 8, 3.2) + C(17, 9, 2.6) + '<path d="M3 20v-1a5 5 0 0 1 5-5h2a5 5 0 0 1 5 5v1M16 14.2a4 4 0 0 1 5 3.8v1"/>',
    heart: '<path d="M20.8 5.6a5.5 5.5 0 0 0-7.8 0L12 6.7l-1-1.1a5.5 5.5 0 0 0-7.8 7.8L12 22l8.8-8.6a5.5 5.5 0 0 0 0-7.8z"/>',
    chev: '<path d="m9 18 6-6-6-6"/>',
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
  P.share = C(18, 5, 3) + C(6, 12, 3) + C(18, 19, 3) + '<path d="m8.6 13.5 6.8 4M15.4 6.5l-6.8 4"/>';
  const ico = (n, s = 20) => `<svg width="${s}" height="${s}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${P[n] || ''}</svg>`;
  const el = (n, s = 20, cls = '') => { const e = document.createElement('span'); if (cls) e.className = cls; e.innerHTML = ico(n, s); return e; };

  // the flag, flat. viewBox picks which part of it you see.
  const flag = (vb, par) => `<svg viewBox="${vb}" preserveAspectRatio="${par || 'xMidYMid slice'}" width="100%" height="100%" aria-hidden="true">` +
    '<rect width="100" height="50" fill="#E03C31"/><rect y="50" width="100" height="50" fill="#001489"/>' +
    '<path d="M0 0L38 50H100M0 100L38 50" stroke="#fff" stroke-width="26" fill="none"/>' +
    '<path d="M0 0L38 50H100M0 100L38 50" stroke="#007A4D" stroke-width="16" fill="none"/>' +
    '<path d="M0 14L31 50L0 86Z" fill="#FFB612"/><path d="M0 24L20 50L0 76Z" fill="#000"/></svg>';

  // logo: a pin inside a four-colour radius ring (Spotta). Transparent, so it sits on white or on a white tile.
  const logo = () => '<svg viewBox="0 22 100 96" width="100%" height="100%" aria-hidden="true">' +
    '<clipPath id="zaC"><path d="M74.6 38.5L76.1 38.2L78.9 39.1L83.5 39.2L84.6 39.7L86.0 46.2L88.1 51.3L88.1 61.0L85.3 59.7L84.2 60.3L82.1 63.7L82.1 66.0L82.5 66.0L83.5 67.9L84.6 68.7L87.0 69.1L88.2 69.1L88.3 66.1L93.0 66.3L91.2 74.4L90.3 76.2L84.9 81.5L80.4 89.5L77.8 93.1L66.7 103.5L60.2 107.4L56.0 107.5L55.2 108.2L55.1 109.2L51.8 108.9L50.8 110.1L44.9 109.1L42.7 109.6L38.9 109.2L37.3 109.5L35.0 111.3L30.8 111.3L28.4 111.9L25.7 113.8L23.7 113.6L21.9 112.8L22.1 112.0L20.9 111.2L19.5 111.3L19.1 109.6L17.9 109.6L17.5 111.2L17.3 110.9L16.9 109.5L17.0 108.7L17.6 108.4L17.4 107.4L14.5 102.9L14.6 101.6L14.9 101.4L15.3 101.8L16.4 101.0L16.8 100.2L16.2 95.6L11.7 87.8L9.6 81.6L7.0 76.9L8.6 75.9L9.2 74.0L10.2 73.4L11.8 74.8L11.7 76.2L12.2 77.4L15.7 78.4L21.2 78.8L23.2 76.6L25.5 75.9L25.5 53.9L27.9 56.1L29.7 60.8L29.8 62.2L28.9 63.9L29.2 66.2L34.5 66.3L39.2 62.0L40.7 58.0L41.6 57.1L43.3 57.0L46.0 58.9L50.4 60.2L54.1 59.5L54.8 58.9L56.5 53.8L59.1 53.0L61.4 50.7L62.7 46.8L66.2 44.5L68.6 41.5L71.8 40.2L73.4 38.6Z"/></clipPath><g clip-path="url(#zaC)"><rect x="4" y="36" width="92" height="40.0" fill="#E03C31"/><rect x="4" y="76.0" width="92" height="40.0" fill="#002395"/><path d="M-2 30L40.800000000000004 76.0L102 76.0M-2 122L40.800000000000004 76.0" fill="none" stroke="#fff" stroke-width="21.6" stroke-linejoin="miter"/><path d="M-2 30L40.800000000000004 76.0L102 76.0M-2 122L40.800000000000004 76.0" fill="none" stroke="#007A4D" stroke-width="12.0" stroke-linejoin="miter"/><polygon points="2,45.6 2,106.4 31.2,76.0" fill="#FFB612"/><polygon points="2,51.2 2,100.80000000000001 25.6,76.0" fill="#000"/></g><path d="M74.6 38.5L76.1 38.2L78.9 39.1L83.5 39.2L84.6 39.7L86.0 46.2L88.1 51.3L88.1 61.0L85.3 59.7L84.2 60.3L82.1 63.7L82.1 66.0L82.5 66.0L83.5 67.9L84.6 68.7L87.0 69.1L88.2 69.1L88.3 66.1L93.0 66.3L91.2 74.4L90.3 76.2L84.9 81.5L80.4 89.5L77.8 93.1L66.7 103.5L60.2 107.4L56.0 107.5L55.2 108.2L55.1 109.2L51.8 108.9L50.8 110.1L44.9 109.1L42.7 109.6L38.9 109.2L37.3 109.5L35.0 111.3L30.8 111.3L28.4 111.9L25.7 113.8L23.7 113.6L21.9 112.8L22.1 112.0L20.9 111.2L19.5 111.3L19.1 109.6L17.9 109.6L17.5 111.2L17.3 110.9L16.9 109.5L17.0 108.7L17.6 108.4L17.4 107.4L14.5 102.9L14.6 101.6L14.9 101.4L15.3 101.8L16.4 101.0L16.8 100.2L16.2 95.6L11.7 87.8L9.6 81.6L7.0 76.9L8.6 75.9L9.2 74.0L10.2 73.4L11.8 74.8L11.7 76.2L12.2 77.4L15.7 78.4L21.2 78.8L23.2 76.6L25.5 75.9L25.5 53.9L27.9 56.1L29.7 60.8L29.8 62.2L28.9 63.9L29.2 66.2L34.5 66.3L39.2 62.0L40.7 58.0L41.6 57.1L43.3 57.0L46.0 58.9L50.4 60.2L54.1 59.5L54.8 58.9L56.5 53.8L59.1 53.0L61.4 50.7L62.7 46.8L66.2 44.5L68.6 41.5L71.8 40.2L73.4 38.6Z" fill="none" stroke="#30363B" stroke-width="1.3" stroke-linejoin="round"/><path d="M71.3 85.8L73.2 84.7L73.4 83.4L74.2 82.6L74.7 80.8L74.3 79.7L72.4 78.5L70.7 76.7L66.1 78.8L64.4 81.4L62.5 83.2L64.2 87.1L66.2 88.8L67.7 89.0L69.5 86.1Z" fill="#fff" stroke="#fff" stroke-width="1.4" stroke-linejoin="round"/><g transform="translate(67.7 62.4) scale(0.62) translate(-50 -80)"><path d="M50 80C50 80 31 59 31 41a19 19 0 0 1 38 0c0 18-19 39-19 39z" fill="#4B545C" stroke="#fff" stroke-width="6" stroke-linejoin="round" paint-order="stroke"/><circle cx="50" cy="41" r="7" fill="#fff"/></g></svg>';
  // Cape Town for the home hero: Devil's Peak, flat-topped Table Mountain with its cloud, Lion's Head and the city below
  const skyline = () => '<svg viewBox="0 0 400 130" preserveAspectRatio="xMidYMax slice" width="100%" height="100%" aria-hidden="true">' +
    '<defs><linearGradient id="tmA" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#8FA3BC"/><stop offset="1" stop-color="#5E7590"/></linearGradient><linearGradient id="tmB" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#52687F"/><stop offset="1" stop-color="#34465A"/></linearGradient><linearGradient id="tmC" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".95"/><stop offset="1" stop-color="#fff" stop-opacity=".55"/></linearGradient></defs>' +
    '<path d="M0 130V100C22 94 44 76 60 58L70 46 80 56 98 52 112 46H294L306 52 314 70C324 62 334 56 346 56 358 56 368 70 380 80L400 90V130Z" fill="url(#tmA)"/>' +
    '<path d="M112 46H294L300 50 296 56H108z" fill="#fff" opacity=".12"/>' +
    '<path d="M100 48C118 34 140 42 158 37 176 32 196 42 214 37 232 32 254 42 272 37 286 34 298 41 308 52 300 60 290 55 280 62 270 68 258 60 246 66 232 72 222 64 208 68 194 72 182 64 168 68 152 72 140 64 126 64 114 64 106 58 100 48Z" fill="url(#tmC)"/>' +
    '<path d="M288 54C300 62 308 76 316 90 304 84 294 76 286 64Z" fill="#fff" opacity=".55"/>' +
    '<path d="M0 130V112C40 102 90 100 140 103S230 106 280 99 360 96 400 106V130Z" fill="url(#tmB)"/>' +
    '<g fill="#26323F"><rect x="150" y="108" width="9" height="16"/><rect x="161" y="102" width="11" height="22"/><rect x="174" y="110" width="9" height="14"/><rect x="185" y="98" width="13" height="26"/><rect x="200" y="106" width="9" height="18"/><rect x="211" y="100" width="11" height="24"/><rect x="224" y="108" width="12" height="16"/><rect x="238" y="104" width="9" height="20"/></g>' +
    '<g fill="#FFD27A" opacity=".8"><rect x="188" y="104" width="2" height="2"/><rect x="193" y="110" width="2" height="2"/><rect x="164" y="108" width="2" height="2"/><rect x="214" y="106" width="2" height="2"/><rect x="228" y="112" width="2" height="2"/></g>' +
    '<path d="M0 124C60 118 130 124 200 122S340 116 400 124V130H0z" fill="#1E2833"/></svg>';
  const swoosh = () => '<svg viewBox="0 0 200 64" preserveAspectRatio="none" width="100%" height="100%" aria-hidden="true"><g fill="none" stroke-linecap="round" stroke-width="6"><path d="M200 6C160 6 130 22 96 54" stroke="#007A4D"/><path d="M200 18C170 18 146 30 120 58" stroke="#FFB612"/><path d="M200 30C182 30 168 38 152 60" stroke="#E03C31"/><path d="M200 42C192 42 186 46 178 60" stroke="#2F54EB"/></g></svg>';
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
    const pg = (id, href, ic, key, label) => `<a href="${href}" data-pg="${id}"><span>${ico(ic, 24)}</span><span data-i="${key}">${label}</span></a>`;
    const tmp = document.createElement('div');
    tmp.innerHTML =
      '<nav class="dock" aria-label="Main">' +
        pg('home', './#home', 'house', 'dHome', 'Home') + pg('map', 'map.html', 'map', 'mapLink', 'Map') +
        pg('feed', 'map.html#feed', 'chat', 'dChat', 'Chat') + pg('report', './#report', 'shield', 'dReport', 'Report') +
        `<button id="moreBtn" type="button" aria-label="Settings"><span>${ico('gear', 24)}</span><span>Settings</span></button></nav>` +
      '<div class="sheet" id="helpSheet" hidden><h3 data-i="helpTitle">Need help right now?</h3><div id="emerg"></div>' +
        '<p class="note" data-i="helpNote">Spotta is not an emergency service and nobody watches it live. If someone is in danger, call.</p>' +
        '<button class="btn sec" id="helpClose" type="button" data-i="close">Close</button></div>' +
      '<div class="sheet" id="moreSheet" hidden><h3>Settings</h3><div class="menu">' +
        `<a class="mrow inbox" href="map.html#me:inbox"><span class="mi">${ico('bell', 24)}</span><span>Inbox<small>Replies and alerts for you</small></span><b class="mbadge" id="mUnread" hidden></b><span class="chv">${ico('chev', 18)}</span></a>` +
        `<a class="mrow prof" href="map.html#me"><span class="mi">${ico('user', 22)}</span><span>Profile and street cred</span><span class="chv">${ico('chev', 18)}</span></a>` +
        '<h4 class="mh">Preferences</h4><div class="mcard">' +
        (o.lang ? `<label class="mrow"><span class="mi">${ico('globe', 22)}</span><span data-i="langLbl">Language</span><select id="lang" aria-label="Language"><option value="en">English</option><option value="zu">isiZulu</option><option value="xh">isiXhosa</option><option value="af">Afrikaans</option><option value="st">Sesotho</option></select></label>` : '') +
        (o.size ? `<div class="mrow"><span class="mi">${ico('type', 22)}</span><span data-i="textSize">Text size</span><span class="seg"><button type="button" data-sz="0" aria-label="Normal text">A</button><button type="button" data-sz="1" class="big" aria-label="Large text">A</button></span></div>` : '') +
        `<div class="mrow"><span class="mi">${ico('sun', 22)}</span><span data-i="thTheme">Appearance</span><span class="seg" id="thSeg"><button type="button" data-th="auto" data-i="thAuto">Auto</button><button type="button" data-th="light" data-i="thLight">Light</button><button type="button" data-th="dark" data-i="thDark">Dark</button></span></div>` +
        '</div><h4 class="mh">Community</h4><div class="mcard">' +
        `<a class="mrow" href="map.html#trends"><span class="mi">${ico('map', 22)}</span><span>Stats</span><span class="chv">${ico('chev', 18)}</span></a>` +
        `<a class="mrow" href="support.html"><span class="mi">${ico('heart', 22)}</span><span>Support Spotta</span><span class="chv">${ico('chev', 18)}</span></a>` +
        `<button class="mrow" id="mShare" type="button"><span class="mi">${ico('share', 22)}</span><span id="mShareLbl" data-i="share">Share Spotta</span></button>` +
        '</div><h4 class="mh">Help and legal</h4><div class="mcard">' +
        `<a class="mrow" href="./#support"><span class="mi">${ico('headset', 22)}</span><span data-i="dSupport">Support</span><span class="chv">${ico('chev', 18)}</span></a>` +
        `<a class="mrow" href="legal.html"><span class="mi">${ico('doc', 22)}</span><span data-i="lLegal">Legal and privacy</span><span class="chv">${ico('chev', 18)}</span></a>` +
        '</div>' +
      '</div><p class="ver" data-ver></p><button class="btn sec" id="moreClose" type="button" data-i="close">Close</button></div>';
    while (tmp.firstChild) document.body.append(tmp.firstChild);
    const open = id => { ['helpSheet', 'moreSheet'].forEach(x => { $('#' + x).hidden = x !== id; }); };
    const shut = () => { $('#helpSheet').hidden = true; $('#moreSheet').hidden = true; };
    $('#moreBtn').onclick = () => { open('moreSheet'); try { const t = localStorage.getItem('mp_token'); if (t) fetch('/api/map/me', { headers: { authorization: 'Bearer ' + t }, credentials: 'omit', referrerPolicy: 'no-referrer' }).then(r => r.ok ? r.json() : null).then(d => { const b = document.getElementById('mUnread'); if (b && d && d.unread) { b.textContent = d.unread; b.hidden = false; } }).catch(() => {}); } catch (_) {} };
    $('#moreClose').onclick = shut; $('#helpClose').onclick = shut;
    const hb = $('#helpBtn'); if (hb) hb.onclick = () => open('helpSheet');
    document.addEventListener('keydown', e => { if (e.key === 'Escape') shut(); });
    document.addEventListener('pointerdown', e => { const m = $('#moreSheet'), hp = $('#helpSheet'); if ((m.hidden && hp.hidden) || e.target.closest('.sheet,#moreBtn,#helpBtn,.dock')) return; shut(); }, true);
    $('#mShare').onclick = async () => {
      const r = await share({ title: 'Spotta', text: 'Together for a safer, connected community.', url: location.origin + '/' });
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
    (root || document).querySelectorAll('[data-ver]').forEach(e => { e.textContent = 'Version ' + VERSION + ', build ' + BUILD + ' · © 2026 Spotta. All rights reserved.'; });
  }
  return { VERSION, BUILD, LEGAL, ico, el, flag, logo, skyline, refOf, share, fill, mountChrome, setActive };
})();
