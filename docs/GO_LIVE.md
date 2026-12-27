# Spottaz go-live checklist

Operator: Spottaz, a sole proprietorship in South Africa (no company). Updated 12 December 2026.

## Ready
- Web app (PWA) on Cloudflare Pages; push to `main` deploys.
- Anonymous pseudonyms, rounded locations, privacy grid, tips anonymous.
- Chat: report threads (comments on reports) and topic threads, flagging (3 flags hides), rate limits.
- Surge alerts (5+ reports from 3+ people within 3 km in 3 hours), risk shading, official alerts hook.
- Legal page: privacy (POPIA), rights, terms, community rules, law, copyright, donations, contact.
- Donations by voluntary EFT only (Support Spottaz page). No in-app payments.
- LICENSE (all rights reserved). Footer notice on every page.

## You must do before launch
1. **Contact email** for the Information Officer and takedown notices: put it in `public/legal.html` section 7 (marked "to be confirmed").
2. **Information Regulator**: register the owner as Information Officer (free, online, inforegulator.org.za).
3. **POPIA/ECTA review** of `legal.html` by a South African lawyer (about one hour; it is a draft).
4. **Trading name**: confirm "Spottaz" is free (CIPC name search; CIPC does not register sole-proprietor names, so check the trade marks register too). We use "Spottaz" without the registered mark symbol.
5. **Admin account**: create it with the setup token and store the token safely.
6. **Real-phone checks** (cannot be tested in the cloud): background push, SOS call and SMS, start navigation, add to home screen on iPhone and Android.
7. **Tiles**: the free OpenStreetMap tile server is for light use only. At launch set `TILE_URL` to a paid or self-hosted provider (MapTiler, Stadia, Protomaps).
8. **Cloudflare plan**: Pages Functions free tier is 100,000 requests/day and D1 has daily row limits. Move to the Workers Paid plan (about US$5/month) before any real promotion. See `docs/LOAD_TEST.md`.
9. **Bank**: Capitec business account details are public on the Support page by choice. Check statements for the reference "SPOTTA".
10. **Translations**: isiZulu and isiXhosa strings added since build 090 fall back to English until reviewed.

## Later
- Native push (FCM/APNs) and store apps through the Capacitor shell in `mobile/` (needs Apple developer account about US$99/year, Google Play about US$25 once).
- SMS provider, official alert feeds, admin screen for chat moderation (server routes exist).
- Live dam levels in-app (links to DWS weekly report exist).

## PWA or store app?
Launch as a PWA now. Users open the link and tap Add to Home Screen. Push on iPhone needs iOS 16.4+ and the app added to the home screen. A store app is optional, mainly for discoverability. Apple may reject a thin web wrapper (guideline 4.2), so only go to stores once native push and SOS are done.

## Partners, weather and SOS (build 141)
- Weather warnings: `GET /api/map/weather-warnings?lat&lng` reads the SAWS CAP feed (http://caps.weathersa.co.za/Home/RssFeed), caches a 15 min digest, tests your point against warning polygons. Shown as an amber/red strip on Home and Map.
- Partners: admin page, Map moderation, choose "Partners (forwarding)". Add name, https webhook URL, centre lat/lng, radius km, categories. Each matching new report is POSTed as JSON with header `x-spotta-signature: sha256=<HMAC of body with the partner secret>`. The secret is shown once when added. Payload: event, id, category, group, lat, lng (4 dp), reported_at. No user data.
- Live services with SOS: the SOS sheet only dials (10111, 112, 10177 etc). A real live link needs a signed agreement with the service (ADT, Fidelity, Netstar, ER24, Netcare 911, local CPF/neighbourhood watch control rooms): they provide a webhook or API and you add them as a partner.

## Live traffic (build 147)
Create a free TomTom developer key (developer.tomtom.com, Traffic API) and add it in Cloudflare Pages > siza-app > Settings > Variables and secrets as a secret named `TOMTOM_KEY`. Until then the Live traffic row stays hidden. Free tier ~2,500 tile requests a day; edge caching (60 s) stretches it, but plan to pay at launch scale.
