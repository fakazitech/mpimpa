# Mpimpa Hotline governance and compliance pack

Status: draft v0.6 (29 Nov 2026). Written by the product team, **not reviewed by an attorney**. Section numbers and thresholds come from published summaries and should be checked against the current Acts before launch.

## 1. The honest risk summary

1. **Special personal information.** Tips describe alleged criminal behaviour of third parties. POPIA s26 prohibits processing this unless a s27(1) exception applies (consent, establishing or defending a right or obligation in law, etc.) or the Information Regulator grants authorisation under s27(2). s33 (criminal behaviour) is aimed at bodies charged by law with applying criminal law and at responsible parties who obtained the information lawfully. Mpimpa Hotline is neither the police nor able to get consent from the person named. **Ask a POPIA attorney which ground applies and whether to apply to the Regulator for prior authorisation before launch.** This is the biggest legal question in the project.
2. **Defamation exposure.** Anonymous allegations about named people. Mitigations built in: map pins carry no free text; tips are never published; screeners reject nationality-based and guilt-by-association tips.
3. **Cross-border transfer (s72).** D1 has no Africa location. Data may sit in Europe. Needs a transfer basis (provider data processing agreement, binding terms) and a line in the privacy notice (done).
4. **Personal liability.** A sole trader is personally liable. Register a company (Pty Ltd or NPC) and take out cyber and professional indemnity cover before public launch.
5. **Partnership option.** An established NGO or Crime Line/Crime Stop style operator already has lawful grounds, vetted staff and police links. A partnership may be safer than running screening alone.

## 2. Roles

| Role | Who | Duties |
|---|---|---|
| Responsible party | The registered company | Accountable under POPIA s8 |
| Information Officer | Named director/owner (default is the head of the body) | Register with the Information Regulator before taking up duties (s55-56); deputy officer recommended |
| Admin | Founder + one backup | Create screeners, run clean-up, handle breaches |
| Screener | Vetted individuals | Read tips, reply, refer, keep notes. Signed confidentiality undertaking |
| Map moderator | Screener role | Review flagged pins, remove, ban |

## 3. Retention schedule (enforced by the admin "Clean up old data" button)

| Data | Keep | Then |
|---|---|---|
| Open / referred tips | While needed; review yearly | Close or delete |
| Closed / rejected tips and photos | 12 months | Deleted by clean-up |
| Map pins | Hidden at expiry (3-48 h) | Deleted 30 days after expiry |
| Reporter-requested deletion | Immediately via "Delete my tip" | Tip, messages, photos removed |
| Proof-of-work records | 3 hours | Self-deleting |

Run the clean-up at least monthly. Put a recurring reminder in the admin calendar.

## 4. Screening and referral procedure

1. Read the tip. Does it describe conduct (what, where, when)? If it targets a group (nationality, race, religion) or only a relationship, set status `rejected` with a reason.
2. Is anyone in immediate danger? Mpimpa Hotline is not live. If a reporter's message says so, the screener tells them to call 10111.
3. Child sexual abuse suspicions: the screener refers to SAPS (Family Violence, Child Protection and Sexual Offences unit) and keeps a record of the referral (s54 of the Sexual Offences Act). Do not copy or forward images.
4. Corruption of R100 000 or more: refer to the Hawks (DPCI) or the relevant body (e.g. Public Protector, SIU, Corruption Watch). Record the reference number.
5. Record the referral (to whom, when, reference) in `referred_to` and `screener_notes`. Reply to the reporter through the code-based thread only.
6. Never contact the person named in a tip. Never confirm to anyone that a tip exists.

## 5. Incident response (security compromise)

1. Contain: rotate `SESSION_SECRET`, disable affected screener accounts. Never rotate `CODE_PEPPER` unless the data is already lost (it invalidates every tip code).
2. Assess what was accessed.
3. Notify the Information Regulator as soon as reasonably possible through its eServices portal (s22), and the affected people where they can be reached. Because users are anonymous, also publish an in-app notice.
4. Keep a log of the incident, decisions and fixes.

## 6. Law enforcement and third-party requests

- Only act on a written, lawful request (subpoena, court order, s205 Criminal Procedure Act request). Log it.
- State truthfully that Mpimpa Hotline holds no names, phone numbers or IP addresses.
- Refuse informal requests (including from police acting informally, journalists, or the person named).

## 7. Vendor management

- Cloudflare: accept the Data Processing Addendum; record hosting regions; review annually.
- Map tiles: OpenStreetMap's public servers are not for production traffic. Switch to a paid provider with a contract before launch.

## 8. Documents to complete before launch

- [ ] Register the company and obtain insurance
- [ ] Attorney opinion on s26/s27/s33 and s72 (above)
- [ ] Register the Information Officer with the Information Regulator
- [ ] Publish a PAIA manual (check exemptions for small private bodies)
- [ ] Complete the placeholders on `legal.html` (operator, Information Officer, hosting regions, PAIA)
- [ ] Screener confidentiality undertakings and vetting
- [ ] Data protection impact assessment (use this document as the starting point)
- [ ] Native-speaker review of the isiZulu, isiXhosa, Afrikaans and Sesotho text
- [ ] Moderation appeals contact
- [ ] Cloudflare rate-limit rules on `/api/tips` and `/api/map/join`

## 9. Known gaps in the build

- No scheduled retention job: clean-up is a manual admin action.
- No "delete my map account" feature yet. Map accounts hold only a random nickname and a hashed secret.
- Legal pages are English only.
- Background push alerts do not exist; alerts only work while the page is open.
