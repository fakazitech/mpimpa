# Spottaz Pulse (community feed) and Spottaz Chat: assessment and plan

Status: proposal for review. No feed or chat code has been written.

## 1. Assessment of the app as it is

- Hosting and data: Cloudflare Pages Functions, D1 (SQLite) `siza`, R2 `siza-evidence`. There is no Supabase in this repo. The briefs say "reuse Supabase if present". It is not present, so the plan reuses D1 and R2 and adds no second backend.
- Identity: pseudonymous. `POST /api/map/join` returns a random nickname and a signed token (stored on the phone, with a backup key). There is no email, phone number or profile. This matches the privacy promise, and it limits what chat can safely offer (see risks).
- Realtime: none. The map polls. Pages Functions cannot hold WebSockets.
- Notifications: in-page only while the app is open. No web push yet.
- Anti-abuse already in place: proof-of-work on join, per-user and per-cell rate limits, location snapping and blur, flag-to-hide on pins, privacy zones.
- Navigation: Home, Map, Report, Support, More.

## 2. Proposed experience

Feed ("Pulse") lives on Home and gets its own tab. Chat lives under a new Chat tab.

Dock becomes: Home, Map, Pulse, Chat, More (Report and Support move to Home tiles and the More sheet, both already reachable from Home).

Pulse
- Post types: chat, community alert, question, poll, photo, offer help, recommend a place.
- Filters: For you, Nearby, Trending, Latest, Alerts, Discussions, Polls.
- Reactions: agree, disagree, comment, appreciate, plus a derived "trending" badge.
- Alerts keep their own buttons ("I'm affected too", "I can confirm", "I have an update", "This isn't happening here"). Confirmations are stored separately from votes. Votes never hide or demote an emergency alert.
- Trending score = recency decay x distinct engaged members x relevance to the viewer's area. Raw vote count alone is never the score.

Chat
- Neighbourhood rooms, based on the area cell the user chooses (never exact location).
- Groups: public or private, with admins.
- Direct messages: request, accept, block, report.

## 3. Database changes (additive migrations only)

New tables, none of the existing tables are altered or renamed:

- `feed_posts` (id, user_id, kind, body, area_cell, poll_id, pin_id, created_at, edited_at, status)
- `feed_reactions` (post_id, user_id, kind, ts) primary key (post_id, user_id, kind)
- `feed_comments` (id, post_id, parent_id, user_id, body, ts, status)
- `polls`, `poll_options`, `poll_votes` (one vote per member, closes_at)
- `alert_responses` (pin_id, user_id, kind: affected | confirm | update | disagree, note)
- `chat_rooms` (id, kind: hood | group | dm, name, description, area_cell, privacy, created_by)
- `chat_members` (room_id, user_id, role, joined_at, muted, last_read_id)
- `chat_messages` (id, room_id, user_id, body, reply_to, media_id, ts, edited_at, deleted_at)
- `chat_reactions`, `chat_pins`
- `dm_requests` (from_user, to_user, status), `blocks` (user_id, blocked_id)
- `reports` (target_kind, target_id, reporter_id, reason, ts), `notif_prefs`
- Indexes on (room_id, id) and (area_cell, created_at).

Row-level policy: D1 has no RLS, so access control is enforced in the Functions layer. Every chat read and write checks `chat_members`. Private rooms and DMs return 404 to non-members. This needs a dedicated test suite.

## 4. Realtime options

1. Short polling with `since_id` every 3 s while a chat is open, 20 s on lists. Cheap, works today, fine for the first few thousand users.
2. Durable Objects with WebSockets, one per room. True realtime and typing indicators. Needs the Workers Paid plan. Recommended once polling hurts.

Recommendation: ship with polling, hide typing indicators until Durable Objects.

## 5. Risks to decide before building

- Anonymous strangers plus private messaging plus images is the highest-risk combination in the product (grooming, harassment, sexual content, scams). Options: no DMs in v1, or DMs only between members who share a room and have accepted a request; no images in DMs; rate limits; report and block; admin review queue.
- Child safety: age gate is already 18+. Keep it and say so in the chat rules.
- POPIA: messages are personal information. Needs retention limits (suggest 90 days for rooms, delete on request), a deletion path, and updated privacy notice.
- Moderation: needs an admin screen, word filters for obvious abuse, auto-hide after N reports, a named responsible person.
- Public photos: strip EXIF (already done for map photos), size caps, no hotlinking.
- Cost: images and polling grow R2 and D1 usage. Budget alert recommended.
- Safety content: community votes must never suppress emergency information. Alerts of urgent categories always show.
- Monetisation readiness: add a nullable `sponsor_id` and `label` column on posts, always labelled "Sponsored". No payments in this phase.

## 6. Delivery plan

1. Phase 1: Pulse feed with posts, reactions, comments, polls, alert responses. Polling only. About one build.
2. Phase 2: Neighbourhood rooms and groups (text and images), moderation tools, reports.
3. Phase 3: DMs with requests and blocking, notification preferences, pinned messages, search.
4. Phase 4: Durable Objects realtime, typing indicators, web push.

Each phase gets its own migration, tests (access control, vote switching, duplicate votes, poll close, trending), and a regression run of the existing suites.

## 7. Decisions needed

1. DMs in v1: yes or no?
2. Polling first, or move to Workers Paid and Durable Objects now?
3. Dock change: replace Report and Support with Pulse and Chat, or keep five tabs and move Map under Home?
4. Moderator: who reviews reports, and what is the response time we promise?
