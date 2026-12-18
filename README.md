# NXT — Creator Community

A static, multi-page community website for NXT: a South African creator network connecting creators, gaming communities, collaboration opportunities and brand partners.

## Pages
- `index.html` — home and community introduction
- `creators.html` and `creator.html?id=...` — creator roster and individual profile pages
- `creator-login.html` / `creator-dashboard.html` — Supabase email/password authentication and protected session landing
- `collab.html` — collaboration page (form → `/api/inquiries`)
- `sponsors.html` — brand/sponsorship page (form → `/api/inquiries`)
- `tournaments.html` — standings (`data.js`) and Supabase tournament listings/registration
- `player-login.html` / `player-dashboard.html` — player auth + in-page overview, open tournaments, registrations, matches, leaderboards, announcements, profile and password settings
- `admin.html` — owner-only admin workspace (Supabase `superadmin` role)
- `shop.html` / `checkout.html` — NXT Supply catalogue, EFT checkout, order lookup and proof upload

## Deployment
Upload the contents of this folder to the GitHub repository connected to Vercel. Keep the root `index.html` at repository root. Vercel serves static files and the `/api/*` serverless functions.

### Required Vercel environment variables

| Variable | Purpose |
|----------|---------|
| `RESEND_API_KEY` | Optional email notifications via Resend |
| `RESEND_FROM` | Optional verified Resend sender |
| `NXT_INQUIRY_EMAIL` | Optional recipient for enquiry notifications |
| `TEST_EMAIL_SECRET` | Optional. Protects `/api/test-email` |
| `SUPABASE_URL` | Supabase project URL (server-side) |
| `SUPABASE_SERVICE_ROLE_KEY` | Server-side DB + storage access — **never** put in frontend |
| `NXT_BANK_NAME` | EFT display: bank name |
| `NXT_BANK_ACCOUNT_NAME` | EFT display: account name |
| `NXT_BANK_ACCOUNT_NUMBER` | EFT display: account number |
| `NXT_BANK_BRANCH_CODE` | EFT display: branch code |

After setting keys, redeploy. Until a custom domain is verified in Resend, the API uses `onboarding@resend.dev`.

---

## Tournament registration & payments (Stage 1)

### Schema
Run the Supabase SQL files in the order shown in `DEPLOY.md`. They create / extend:

- `tournaments`
- `registrations` (unique `registration_id`, `payment_reference`, full player fields, payment status machine)
- `payments`
- `payment_proofs`
- `payment_audit_log`
- Storage bucket `payment-proofs` (private, 5 MB, jpeg/png/webp/pdf)

### API endpoints

| Route | Purpose |
|-------|---------|
| `POST /api/registrations` | Create registration + unique IDs. Returns bank details when method is `eft`. |
| `POST /api/payments-eft` | Upload EFT proof (base64), set status `pending_verification` |
| `POST /api/admin-payments` | Admin list / approve / reject / note (verified Supabase `superadmin` session) |

### Payment statuses
`awaiting_payment` → `payment_submitted` / `pending_verification` → `paid` | `payment_rejected` | `cancelled` | `refunded`

- **Free** tournaments → immediately `paid`
- **EFT** → player pays with unique reference, uploads proof → admin approves
- **Card payments** → disabled. Tournament payments are EFT-only until the PayFast account is approved and its integration is implemented.

### Security notes
- Supabase service role key stays on Vercel only
- PayFast is intentionally not integrated yet; payment handling will change after account approval
- Players cannot change their own payment status
- Admin actions are audited in `payment_audit_log`
- NXT is not represented as a registered company; EFT remains fully usable

### Shop status
Shop orders use server-authoritative item prices, EFT instructions, proof upload, owner-side payment verification, fulfilment/tracking fields, and order lookup by order number plus email. Refund statuses are administrative records only; the actual refund must be processed outside this site before it is marked refunded.

---

## What works out of the box
- Static pages, navigation, cart (localStorage), scroll animations
- Existing NXT founder creator profiles (`NXT_CREATORS`) and approved creator profiles from Supabase
- Tournament group standings from `data.js`
- Player dashboard data from Supabase (account-owned registrations, open events, fixtures, standings and public announcements)
- Collab + sponsor forms post JSON to `/api/inquiries` (Supabase persistence is required; Resend email notifications are optional)
- EFT registration and admin payment review APIs
- Registration / EFT / admin API scaffolding (needs schema + env vars)

## What still needs configuration

1. **Resend email** — set `RESEND_API_KEY`; verify a sending domain for production.
2. **Supabase Auth** — URL + anon key in `app.js`; enable Email provider; set Site URL + redirects.
3. **Supabase schema** — run `schema.sql`, `platform-v2.sql`, `fixtures.sql`, `shop-orders.sql` and `partnerships.sql` in order; set service role + bank env vars. The platform migration limits profiles, gaming identifiers and registrations to their owners, and exposes only public announcements and approved creator profiles.
4. **Owner access** — grant the authorized owner's Supabase user the `superadmin` role as described in `DEPLOY.md`. Admin APIs verify the access token and role server-side; no shared browser key is used.

## Motion and accessibility
Scroll reveal animations use IntersectionObserver and respect `prefers-reduced-motion`.


See **PLATFORM.md** for the full audit, schema order, and roadmap.
