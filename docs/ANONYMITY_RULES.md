# Spottaz anonymity and pseudonym rules

Plain-language rules, and where each one is enforced in the code. Not legal advice: have an attorney check these against POPIA before launch.

## The ten rules

1. **We never ask for a real name.** No sign-up form has a name, phone number or email field. (App: join flow, `functions/_lib/map.js` `join`.)
2. **Names are given, not chosen.** The server makes a random pseudonym (e.g. "Swift Impala 42") when someone joins. Nobody can type or edit one, so nobody can pick a name that points at a real person.
3. **A different alias in every room.** Chat shows an alias derived from a secret key, the member and the room. The same person looks like two strangers in two rooms, so rooms cannot be linked by name. The account pseudonym is never shown in chat. (`aliasFor` in `functions/_lib/chat.js`.)
4. **Other members only ever see the alias.** No user id, token, account pseudonym, location or join date is sent to other members. (Tested in `e2e_chat.mjs`.)
5. **Personal details are removed before saving.** Phone numbers, emails, 13-digit ID numbers, links, street addresses, erf/unit numbers, @handles and "my name is…" / "I'm…" / "ek is…" are replaced by "[removed]" on the server, so a modified app cannot skip it. (`scrub` in `chat.js`.)
6. **Be honest about the limit.** Software cannot spot every name ("Thabo told me…"). So the room banner and composer tell people not to share names, and members can report and block.
7. **Map alerts carry no free text.** A pin is a category and a coarse grid square, never a description, a house or a person. Pins and tips are the only places that stay as they are.
8. **Tips stay fully anonymous.** The hotline needs no account. A tip is linked only to a private code, never to a map or chat identity.
9. **Moderators see aliases only.** The admin screen shows the room alias and the message, never anything that identifies a person. Three reports hide a message; a moderator can keep it, remove it, or ban the member (which also removes their pins and messages).
10. **People can leave.** "Delete all my messages" erases a member's messages, room memberships and blocks. Messages are also deleted after 90 days.

## What to decide as the business

- **Information Officer** (POPIA): name the person and publish the contact. Chat messages are personal information.
- **Retention:** 90 days is set in code (`KEEP_DAYS`). Change it if your privacy notice says otherwise.
- **Law enforcement:** decide in advance what you will hand over and require a proper legal request. We hold no names, but we hold messages and the device token.
- **Moderator and response time:** who reviews reports, and how fast. Suggested: a named person, within 24 hours, same day for threats.
- **Minors:** the app is 18+. Keep it in the rules and the terms.
- **Rotation (optional later):** a "new name" button that issues a new account pseudonym and token.

## Not in this version

No direct messages, no images in chat, no group creation by members, no live typing indicators. These are the highest-risk features for stranger-to-stranger contact and are held back on purpose.

## Areas, watches and keeping the wrong people out (build 026)

Limits, all set at the top of `functions/_lib/chat.js`: 3 area rooms per member, 2 watches per organiser, 3 watches per area, 300 members per watch, joining needs you within 20 km of the area, 5 join requests waiting at once.

How thugs are kept out, in layers (none is perfect, so the last layer matters most):
1. **Open area rooms are treated as public.** Anyone near the area can join, so the rules assume a bad person may read it. Nothing sensitive belongs there, and personal details are scrubbed.
2. **Location proof to join.** The phone sends its position once and the server only checks the distance. It is not stored. GPS can be faked, so this stops casual outsiders, not a determined one.
3. **Account age.** Asking to join a watch, or registering one, needs an account at least a day old (`WATCH_MIN_DAYS`).
4. **Watch rooms are approval-only.** The watch admin sees a made-up name and decides. Spottaz staff verify the organiser first (CPF, SAPS, street committee) before the watch exists.
5. **Admin tools.** Remove a message, remove and ban a member, deny or ban a request. Bans stick to that room.
6. **Everyone else.** Report (3 reports hide a message), block, rate limits, and 90-day deletion.
7. **People.** Tell watch admins to meet or phone people before approving them, and to keep patrol times and plans off the app. A pseudonymous app cannot confirm who someone really is.
