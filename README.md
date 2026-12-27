# Spottaz (repo: mpimpa; live address and Cloudflare project names stay siza-app, siza, siza-evidence) build 003: tip-off + neighbourhood map (Cloudflare Pages + D1 + R2)

Tagline: "Speak up. Stay unseen."

## Layout
- `public/`  the PWA (index.html = tip form, map.html = neighbourhood map, admin.html = screeners + map moderation)
- `functions/api/[[path]].js`  tips + screener API (Pages Functions)
- `functions/_lib/map.js`  map API (pins, votes, flags, moderation)
- `public/vendor/`  Leaflet 1.9.4, bundled locally
- `schema.sql`  D1 tables, tip-off and map. Safe to re-run: if you already deployed build 002, paste it into the D1 console again to add the map tables.
- `wrangler.example.toml`  optional, only if you deploy with wrangler

## Deploy (dashboard, no CLI needed)
1. Cloudflare dashboard > Storage & Databases > D1 > Create database `siza`. Open its Console and paste all of `schema.sql`, then run.
2. Storage & Databases > R2 > Create bucket `siza-evidence` (keep it private, no public access).
3. Push this folder to GitHub. Workers & Pages > Create > Pages > Connect to Git.
   - Framework preset: None. Build command: leave empty. Build output directory: `public`.
4. Project > Settings > Bindings (set for Production):
   - D1 database binding: variable `DB`, database `siza`
   - R2 bucket binding: variable `EVIDENCE`, bucket `siza-evidence`
5. Project > Settings > Variables and Secrets (add as encrypted secrets):
   - `SESSION_SECRET`  long random string (40+ chars)
   - `CODE_PEPPER`      long random string (40+ chars). NEVER change it after launch or every tip code stops working.
   - `SETUP_TOKEN`     any long random string, used once
6. Redeploy (bindings and secrets only apply to new deployments).
7. Open `/admin.html` > First-time setup > enter SETUP_TOKEN, your email and a 12+ character password. Then sign in. Add more screeners with "+ Screener". After setup you can delete SETUP_TOKEN.

## Tested locally (51 checks passed)
Submit with proof-of-work, replay block, photo validation, tip codes, reporter replies, screener queue, referral, helpline entry, roles, login lockout, evidence access control.

## Privacy notes
- The API never reads the caller's IP, and tip timestamps are rounded to the minute.
- Tip codes are stored only as an HMAC, so a database leak cannot reveal codes.
- Cloudflare itself keeps network logs outside your control. Do not promise "untraceable".
- Photos are stripped of GPS/EXIF in the browser before upload.

## Known limits
- Spam brake is proof-of-work, not a hard rate limit. Add a Cloudflare WAF rate-limiting rule on `/api/tips` (free plan allows one).
- Run each translation past a native speaker before launch.
- Old photos are never auto-deleted; set a retention policy before launch.

## Map (build 003)
Open `/map.html`. No new secrets or bindings are needed.
- Users get a random nickname and a device token. No phone number, no email. A small proof-of-work stops mass sign-ups.
- Pins hold a category and preset tags only. There is no free text, so a pin cannot name a person or an address.
- Pins snap to a ~165 m grid cell and expire on their own (3 to 48 hours by type). "Still there" extends them, "Not there" x3 hides them, 3 flags hide them for moderator review.
- Limits per user per hour: 5 pins, 40 votes, 10 flags. A repeat report of the same type in the same cell counts as a confirmation.
- Moderators use "Map moderation" in `/admin.html` to restore, remove or ban an author.
- South Africa only (coordinates outside it are refused).
- Alerts work only while the page is open. Real background push needs a push service (build 004).

## Map limits to fix before launch
- Map tiles come from tile.openstreetmap.org, whose usage policy does not allow heavy production traffic. Switch to a paid tile provider before a public launch.
- A device token in the browser is the only identity. Clearing site data creates a new nickname. This is deliberate, and it means bans are easy to dodge. Budget for active moderation.
- Map pages are in English only for now.

## Version
Build 008, version 0.7.1 (set in `public/ui.js`; bump VERSION/BUILD there and the cache name in `public/sw.js`).

## Legal and governance
- `public/legal.html`: privacy notice, terms, community rules, law summary. Fill the highlighted placeholders before launch.
- `docs/GOVERNANCE.md`: roles, retention, screening, incident response, launch checklist, open legal questions. Not reviewed by an attorney.
- Admin: "Clean up old data" enforces the retention schedule. Reporters can delete their own tip from the Check tab.

## Map tiles (build 010)
Tiles are proxied through `/api/tiles/{z}/{x}/{y}.png` so the provider never sees user IPs. Only tiles touching South Africa are served.
Set the optional Pages secret `TILE_URL` to a provider template containing `{z}/{x}/{y}` (key included), e.g. an AfriGIS or MapTiler URL. Unset = OpenStreetMap (development only; not allowed for production traffic).

## Build 015 (v0.12.1): Spotta (now Spottaz)
- Renamed to Spotta (later Spottaz, build 231). D1 `siza`, R2 `siza-evidence`, Pages project `siza-app` (siza-app.pages.dev). Bindings `DB` and `EVIDENCE`; secrets CODE_PEPPER, SESSION_SECRET, SETUP_TOKEN.
- No manual SQL needed after deploy: the server upgrades the map table on the first new-category pin.
- Guests can browse the map; joining happens on first post/confirm. Places come from `/api/poi` (OpenStreetMap via our proxy).
- Admin > More: Load/Remove demo data.

## Build 016 (v0.13.0): reference look
- Home rebuilt to the Spottaz reference: white header, skyline hero, 3x2 tiles, Latest alerts. Bottom bar: Home, Map, Report, Support, More.
- Report an incident grid (Crime, Suspicious, Accident, Fire, Weather, Other) then place on map. Safe travel: destination search (`/api/geo`, optional env NOMINATIM_URL), alerts on the way, Start navigation opens Google Maps, Drive mode for in-app hazard warnings.

## Build 018 (v0.14.0): map is the landing page
- The app opens on the full-screen map (Waze-style light OpenStreetMap tiles, round floating buttons, yellow report button, bottom sheet with "Where to?", Home/Work/New chips, Recent, latest alerts and weather).
- The sheet shows "No alerts near you" / "N alerts near you" the moment the map loads. Sample alerts are labelled.
- `#home` and `#alerts` redirect to `map.html`. Dock: Home, Report, Support, More.
- Default tile provider is OpenStreetMap standard tiles via `/api/tiles/street`; use a licensed provider (TILE_URL) before a large launch.
- No routing provider: navigation hands off to Google Maps.

## Build 022 (v0.13.3)
- Language switch now works on every page (shared `i18n.js`, stored as `mp_lang`): isiZulu, isiXhosa, Afrikaans, Sesotho. First-draft translations, need native review. Long privacy paragraphs and the legal pages stay English.
- Support page: animals (NSPCA), disasters, water, mountain rescue. 5-day weather forecast screen (`#weather`) with warnings.
- Map reports can carry up to 2 photos and one voice note (members only, deleted on expiry).
- Sample alerts now appear anywhere in South Africa; filter sheet has Show all, Hide all and a sample toggle.
- Layout fixes: sheets sit above map controls; hotline step 2 no longer overlaps.
- docs/FEED_AND_CHAT_PLAN.md: proposal only, no feed or chat code yet.

## Build 023 (v0.15.0): night map
- Map page is full-screen and dark by default (OpenStreetMap tiles with a night filter): round dark floating buttons, yellow report button, speed circle, bottom sheet with "Where to?", Home/Work/New chips, Recent places, latest alerts and weather.
- Opens at street level (zoom 17) on your position. Your position is a cyan arrow that turns with your heading. Home and Work show as map pins. Alerts within about 3 km are counted.
- Home page stays the skyline layout; Map is in the dock.
- Night colours come from a CSS filter on the tiles. A dedicated dark style (MapTiler, Stadia) would look closer to Waze: set TILE_URL.

## Build 025 (v0.16.0)
- Theme: Auto (follows the phone), Light or Dark from More > Appearance (`public/theme.js`, key `mp_theme`). The map layer follows the theme until the user picks a layer (`mp_layer2`).
- Chat (`functions/_lib/chat.js`, `public/chat.html`): topic rooms and neighbourhood rooms (5 km area), polling every 3 s, report, block, delete, wipe, 90-day retention. No DMs or images. Dock is now Home, Map, Chat, Report, More (Support moved into More and Home).
- Anonymity rules and enforcement: `docs/ANONYMITY_RULES.md`. Server-side PII scrub, per-room aliases, moderators see aliases only.
- Admin: Map moderation > "Chat: reported messages".
- Tests: `e2e_chat.mjs` (29 checks).

## Build 026 (v0.17.0)
- Map: "Search a place or route" (was "Where to?"), province drill-down to towns, alert radius slider (1 to 25 km), alerts load for the radius and along the route, tap the status to see where the alert is, address search when placing a pin, clearer navigation button.
- Theme: Auto is now a blend (light pages, charcoal header, dock and sheets), not dark.
- Chat: areas come from OpenStreetMap place names near you (no typed names), read before joining, 3 areas per member, verified neighbourhood watches (staff-approved, approval-only rooms, admin tools). Admin > Map moderation has "Chat: watch applications".
- Tests: `e2e_chat2.mjs` (42 checks).

## Build 027 (v0.18.0)
- Reporting is now one tap: Report opens a grid of big icons that post at your location straight away (urgent ones ask "Is anyone in danger?" first). "Somewhere else" switches to search or a crosshair.
- After a report a card offers Add detail (tags, a short note of up to 140 characters screened for names and numbers, photo, voice note) or Undo (within 10 minutes).
- New API: `PATCH /api/map/pins/:id` (own pin: tags and note) and `DELETE /api/map/pins/:id` (own pin, within 10 minutes). `map_pins.note` is added automatically.
- Sheets close by dragging down or tapping the map behind them.
- Radius slider is now 15 to 90 km (default 15) and shows on the card whenever you check an area or a route. Alerts load in tiles so 90 km works.
- Check alerts in a province, a town or a spot you tap on the map. The radius is measured from that area, not from where your phone is, and your location no longer pulls the map back.
- "Alerts near you" is a big View button that opens a list sorted by distance; tap one to see it on the map.
- Map type moved to More (settings). The layers button now only holds Places on the map.
- Drive mode also warns about alerts along the line to your destination and around it when you are close.
- Hotline: specific report types (fake marriage, document and licence selling, police protecting dealers, family meetings, teachers staying quiet, and more), how-you-know chips, a conduct-only rule (reports that accuse a group or nationality are rejected), official corruption, trafficking and licensing lines on the Support page, and a suggested official line for screeners in admin.

## Build 028 (v0.18.1)
- Waze-style icons: filled, colour-coded teardrop pins with a clear picture for each alert type (map pins, the report grid, alert lists and the drive-mode quick bar).

## Build 029 (v0.18.2)
- Back never leaves the app: a Back button on the map and the phone's back gesture close the open sheet, route or card first, then go to the Spottaz home page. In Chat, Back goes from a room to the room list.
- The map opens at neighbourhood level (zoom 15) instead of street level, so it no longer looks zoomed in.

## Build 030 (v0.18.3)
- Opening the map no longer forces the "Search a place or route" sheet. It brings back the map view you left (saved on this phone only), and finds you on the first visit. If location is off it shows a short hint and leaves the sheet closed.

## Build 031 (v0.18.4)
- The bottom card now has three positions: drag or tap its handle to minimise it to a single line (map almost full screen), middle, or expanded. It remembers your choice.
- Every sheet has a visible close button, and the "Selected spot" card sits above the bottom card instead of on top of it.

## Build 032 (v0.18.5)
- Clean map: the dark bottom screen is gone. The map shows one small card (alerts near you with a View button, plus the radius slider). Start navigation and the Drive mode button are removed from the card (Drive mode stays in More).
- Search moved to a search button on the left. Home, Work and recent places now live inside the search sheet.
- The card's × only appears when you are checking an area or a route, and takes you back to "near you".

## Build 033 (v0.18.6)
- Tapping the map names the spot (street, suburb) through `/api/geo?lat=&lng=` (coordinates rounded to ~100 m, proxied, nothing stored).
- Alert icons are bundled Twemoji SVGs (CC-BY 4.0, credited in the legal page), so pins look the same on every phone and work offline.
- Fixed low-contrast header title and bottom-nav labels in Auto mode; redrew the report button.
- Not done: push notifications for nearby alerts; drive mode is untested on a real phone.

## Build 034 (v0.18.7)
- Community feed (More > Community feed, or `map.html#feed`): every public report is a post with Still there / Not there votes (2+ confirms = "Confirmed"), anonymous comments (per-post nickname, scrubbed for names and numbers, 12 per hour, report and delete) and filters for area, radius, period and type.
- Trends (`map.html#trends`): reports in the area and period, change against the previous period, safety vs road split, top types, daily bars, peak hour, confirmed share. API: `/api/map/feed`, `/api/map/stats`, `/api/map/pins/:id/comments`, `/api/map/comments/:id` (+ `/flag`).
- Private tips stay on the Hotline and never appear in the feed.

## Build 035 (v0.18.8)
- Dock icons and labels are larger and have fixed high-contrast colours in Auto, Light and Dark; page bottom padding clears the dock and the phone's home bar.
- Slightly more compact scale (15 px body text, shorter header and hero) so the landing page no longer feels zoomed in.
- Fixed a class-name clash: Trends tiles no longer restyle other `.tile` cards.

## Build 036 (v0.18.9)
- Map: tapping a spot now offers "Report here" (reports at the pinned spot, not your GPS); new Home button under Search always returns to the app.
- Smaller scale across the app (text, tiles, hero, header, dock, map buttons) because phones felt zoomed in.

## Build 037 (v0.18.10)
- Admin > Map moderation > "Feed: reported comments": keep, remove or ban the author. Banning also removes the author's comments.

## Build 038 (v0.18.11)
- Radius slider now redraws the map live: a dashed ring shows the radius and the map zooms to fit it; pins stay visible at that zoom.
- My location resets the radius to 15 km, zooms to your position and fits the 15 km ring.

## Build 039 (v0.18.12)
- Radius view: the map now fits the radius ring edge to edge (fractional zoom, no snapping to whole zoom levels) with a "15 km" label on the ring's north edge.

## Build 040 (v0.18.13)
- Show all / Hide all buttons on Places on the map and on Filter pins.

## Build 041 (v0.18.14)
- My location returns to the street-level view (zoom 16) with the radius back at 15 km; the radius ring and zoom-out only appear while you move the slider.

## Build 042 (v0.18.15)
- In Auto theme the map sheets, cards and buttons are the same white/charcoal as the rest of the app (dark sheets only in Dark mode).
- Add-detail sheet: Photo / Record / Audio file in one tidy row with matching icons.
- Radius slider updates the ring and zoom live in every mode, including a route (ring around the destination, kept in view with you); alerts reload while you drag.

## Build 043 (v0.18.16)
- Fixed the page zooming and sliding sideways on iPhone when typing (fields are now 16 px); Enter closes the keyboard; the field scrolls into view.
- Swipe right from the left screen edge goes back (closes the top window, otherwise returns home). Tapping the map still closes an open window.

## Build 044 (v0.18.17)
- Home button on the map is a labelled charcoal "Home" pill.

## Build 045 (v0.18.18)
- Map controls simplified: Home, menu and locate on the left; one Options button (map type and places, filters, notifications, feed, trends) plus Quick exit on the right; back button removed (swipe from the left edge, or Home).
- The speedo bubble became a Search button.
- One compact alerts pill: count, short list, tappable radius chip (slider opens on tap) and View.
- Your own reports can be edited (tags and note) from the pin, with Remove; every pin has a Comments button that opens its thread in the feed and shows its note. Typed detail is not lost when you tap the map.

## Build 047-051
- Dock Chat tab opens the feed sheet (Feed | Chat | Trends). Area chat reuses /api/map/chat area rooms (needs Overpass). chat.html redirects.
- Feed scope chips by province / all SA (server km cap now 1600). Edit own pin incident type (PATCH category). Radius stops 15/40/90+. Home button restored; Navigate button opens Google Maps. Tap outside closes More/Help sheets.

## Build 231: renamed to Spottaz
- Display name is now Spottaz (spottaz.com). Internal ids are unchanged on purpose: Pages project `siza-app`, cache names `spotta-*`, partner header `x-spotta-signature`, Android/iOS bundle ids.
- Custom domain: spottaz.com is attached to the Pages project (www redirects to the apex via functions/_middleware.js).
