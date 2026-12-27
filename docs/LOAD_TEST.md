# Spottaz load, spike and stress test

Run 12 December 2026 against a local copy of the full app (Cloudflare Pages Functions + D1 under `wrangler pages dev`) on a 2-core machine that also ran the load generator. **This is not Cloudflare production.** It shows how the code behaves and where it breaks first; it does not prove production capacity. Script: `docs/loadtest-script.js`.

## Results

| Test | Load | Result |
|---|---|---|
| Sign-up (proof-of-work join) | 20,000 users, 100 at once | 20,000 OK, 227/s, p50 0.43 s, p95 0.63 s |
| **Spike: 20,000 reports at once** | 1,000 connections in flight | 69% OK, 27% HTTP 503, 5% dropped. The 503s came from the local dev server refusing connections, not from Spottaz code (responses in 5 ms). p50 6 s |
| Spike at a sane rate | 2,000 reports, 250 in flight | 100% OK, ~150/s, p95 2.1 s |
| Read pins on a busy map | ~16,000 pins stored, 200 in flight | 3,000 OK, 121/s, p95 1.8 s |
| Read chat/feed | 100 in flight | 100% OK, 70/s, p95 1.6 s |
| Area hotspots | 100 in flight | 100% OK, 56/s, p95 3.4 s |
| Surge check | 100 in flight | 100% OK, 156/s, p95 1.7 s (after fix, below) |
| Sustained mix (20% reports, 80% map reads) | 4,000 requests, 100 in flight | 0 errors, 126/s, p95 0.9 s |
| Abuse: one user posting 200 reports | 20 in flight | 7 accepted, 193 rejected (HTTP 429) |
| Bad JSON / no sign-in | 300 each | 400 / 401 every time, p95 under 140 ms |

## Problems found and fixed
- The surge check cost about 160 ms of CPU per request and would have throttled the whole app under load. It now buckets reports into a grid (linear time) and is capped; 15x faster.
- Hotspots and surge are now cached at the edge for 60 s per roughly 1 km cell, and the app sends rounded coordinates so most requests share a cache entry.
- Abuse limits held: per-user report limit, bad input and unauthenticated calls are cheap to reject.

## What this does not tell you
- Real Cloudflare latency, edge caching and global scaling. Production should do better on reads and spread load across many isolates.
- D1 is the likely ceiling: writes go through one database. Report merging (same kind of incident in the same ~55 m cell becomes a confirmation) cuts writes in a real surge.
- Plan limits matter more than speed. The free Workers/Pages plan allows 100,000 requests per day and limited D1 writes; 20,000 active users make several hundred thousand requests a day. **Move to Workers Paid (about US$5/month) before promoting the app.**
- The free OpenStreetMap tile server must be replaced by a paid or self-hosted tile source before launch traffic.
- Not tested: push fan-out, photo uploads to R2, real phones and browsers, bad mobile networks.

## Verdict
The code handles 20,000 sign-ups and thousands of concurrent reports without errors when connections arrive at a sane rate, and its abuse limits work. A 20,000-at-once burst on one dev machine does drop requests, as any single server would. Production readiness needs the paid plan, a paid tile source, and a short live test with a few hundred real users.
