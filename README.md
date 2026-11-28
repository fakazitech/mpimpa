# Mpimpa build 002: Cloudflare Pages + D1 + R2

Tagline: "Speak up. Stay unseen."

## Layout
- `public/`  the PWA (index.html = tip form, admin.html = screeners)
- `functions/api/[[path]].js`  the whole API (Pages Functions)
- `schema.sql`  D1 tables
- `wrangler.example.toml`  optional, only if you deploy with wrangler

## Deploy (dashboard, no CLI needed)
1. Cloudflare dashboard > Storage & Databases > D1 > Create database `mpimpa`. Open its Console and paste all of `schema.sql`, then run.
2. Storage & Databases > R2 > Create bucket `mpimpa-evidence` (keep it private, no public access).
3. Push this folder to GitHub. Workers & Pages > Create > Pages > Connect to Git.
   - Framework preset: None. Build command: leave empty. Build output directory: `public`.
4. Project > Settings > Bindings (set for Production):
   - D1 database binding: variable `DB`, database `mpimpa`
   - R2 bucket binding: variable `EVIDENCE`, bucket `mpimpa-evidence`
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
