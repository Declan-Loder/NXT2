# NXT Platform — Audit, Architecture & Roadmap

**Date:** 2026-11-16  
**Stack (verified):** Static multi-page HTML/CSS/JS · Vercel serverless `/api/*` · Supabase (Auth + Postgres + Storage)  
**Not Next.js / React.**

---

## 1. Audit (current state)

### Works
- Public marketing pages (home, creators, collab, sponsors, shop coming-soon)
- Tournament standings UI (`data.js`) + live tournament cards from Supabase
- Tournament registration form with EA ID, Discord, platform, payment method
- Server-side registration create (`/api/registrations`) with unique IDs
- EFT proof upload (`/api/payments-eft`) → Storage + pending verification
- Admin payments API (list / approve / reject / note) + `admin.html` UI
- Creator login/dashboard shell (Supabase Auth)
- **New:** Player login + dashboard sections backed by Supabase
- **New:** Platform identity schema (`profiles`, `user_roles`, `player_profiles`, `gaming_accounts`, `games`, `notifications`, …)
- **New:** Admin management APIs for roles, tournaments, content, partnerships, shop order reviews, and activity
- **New:** Shop EFT order creation, proof upload, owner verification, fulfilment tracking, and email-verified order lookup

### Partial
- Creator profiles still partly hardcoded in `app.js` (`NXT_CREATORS`)
- Tournament engine is registration-focused; fixtures/brackets still static TEAZERS markup
- Tournament card payments are disabled while PayFast account approval is pending
- Shop refund statuses are records only; actual money movement is manual
- Notifications table exists; no UI emitters yet for all events
- Guest registrations allowed without `user_id` (legacy-compatible)

### Missing / next phases
- Full multi-role RBAC UI (moderator, organiser assignment)
- Creator tournament creation wizard + approval workflow
- Team system, fixtures engine, results/standings automation
- Universal multi-game tournament detail pages
- In-app notification centre
- Homepage driven fully by DB featured content
- Social login, password-reset branded pages
- Claim-by-email for legacy guest registrations

### Security posture
- Service role only on Vercel ✓; PayFast credentials will be added after account approval
- Admin APIs require a verified Supabase session with the `superadmin` role
- RLS enabled on identity tables; registration insert public for form UX, ownership via `user_id`
- Card data never stored ✓
- Players cannot flip payment status from the browser ✓

### Retain
- Existing static design system (dark, lime, blue)
- TEAZERS bracket presentation until fixture engine ships
- Resend inquiry forms
- EFT remains the temporary tournament payment path

---

## 2. Database migrations (run in order)

1. `supbase/schema.sql` — registrations, payments, proofs, audit
2. `supbase/platform-v2.sql` — profiles, roles, player/creator, games, user_id on registrations
3. `supbase/fixtures.sql` — matches, result submissions, standings
4. `supbase/shop-orders.sql` — shop order workflow
5. `supbase/partnerships.sql` — partnership enquiry CRM

Preserve existing rows. `user_id` on registrations is nullable for legacy/guest.

**Grant owner access (SQL):**
```sql
INSERT INTO public.user_roles (user_id, role)
VALUES ('YOUR-AUTH-USER-UUID', 'superadmin')
ON CONFLICT DO NOTHING;
```

---

## 3. Environment variables (Vercel)

| Variable | Required for |
|----------|----------------|
| `SUPABASE_URL` | Server APIs |
| `SUPABASE_SERVICE_ROLE_KEY` | Server APIs |
| `NXT_BANK_*` | EFT display |
| `RESEND_API_KEY` | Optional enquiry/order email notifications |
| `RESEND_FROM` | Optional verified sender |
| `NXT_INQUIRY_EMAIL` | Optional enquiry notification recipient |

Frontend anon key remains in `app.js` (publishable).

---

## 4. Implementation phases (status)

| Phase | Status |
|-------|--------|
| 1 Audit + backup guidance | Done (this doc) |
| 2 DB architecture | Done (SQL files) |
| 3 Auth + roles foundation | Done (profiles + roles + player login) |
| 4 Player dashboard | Implemented sections for overview, tournaments, registrations, matches, standings, announcements, profile and settings |
| 5 Registration ↔ user link | Done (JWT → `user_id`) |
| 6 Creator dashboard (full) | v1 live: create/list/open-close tournaments (`/api/tournaments`, creator-dashboard) |
| 7 Multi-game tournament engine | Detail page + create flow live; fixtures still planned |
| 8 Fixtures / results | Fixtures and result review implemented; team/bracket generation remains unsupported |
| 9 Payments | Tournament EFT and shop EFT workflows; PayFast integration deferred pending account approval |
| 10 Admin dashboard | Payment, creator, player, tournament, match, shop, partnership and content sections implemented |
| 11 Notifications / community | Schema ready |
| 12 Design consistency | Ongoing on new pages |
| 13 Shop | EFT order, proof, status lookup, payment review and fulfilment tracking implemented; external card payment and automated refunds are not |
| 14 Security / QA | Ongoing |
| 15 Production checklist | See below |

---

## 5. Production checklist (minimum)

- [ ] Run both SQL migrations in Supabase  
- [ ] Set all Vercel env vars + redeploy  
- [ ] Create Storage bucket policies if uploads fail  
- [ ] Create a player account → register while logged in → confirm row has `user_id`  
- [ ] Submit EFT proof → approve in `admin.html`  
- [ ] Configure and test PayFast after account approval; verify server-side payment notifications before marking registrations paid
- [ ] Confirm no service role key in any HTML/JS served to browser  

---

## 6. Product principle

One account, multiple roles.  
Registrations belong to authenticated players.  
Tournaments have organisers.  
Payments have verifiable status.  
Admin actions are audited.

This release delivers the **identity + registration + payment spine**. Creator tournament authoring, fixtures, and full admin CRM are the next build blocks on the same schema.


## Grant creator access (SQL)

```sql
-- After user signs up, find their id in auth.users / profiles, then:
INSERT INTO public.user_roles (user_id, role)
VALUES ('USER-UUID-HERE', 'creator')
ON CONFLICT DO NOTHING;

-- Optional creator public profile
INSERT INTO public.creator_profiles (user_id, display_name, slug, verification_status)
VALUES ('USER-UUID-HERE', 'Display Name', 'display-slug', 'approved')
ON CONFLICT (user_id) DO UPDATE SET verification_status = 'approved';
```


### New pages this build
- `tournament.html?id=` — public detail + register handoff
- `creator-apply.html` — creator application form
- Admin reviews applications on `admin.html`


## Fixtures migration
Run after platform-v2:
3. `supbase/fixtures.sql` — matches, match_results, tournament_standings

API: `POST /api/matches` (list public; create/result requires organiser auth)
