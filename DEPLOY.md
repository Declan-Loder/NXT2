# NXT — Production deployment checklist

Follow this order. Do not skip steps.

## 1. Supabase (SQL Editor — run in order)

1. `supbase/schema.sql` — tournaments, registrations, payments, proofs, audit
   - If you already had an old `registrations` table and hit `payment_status does not exist`, run `supbase/migrate-existing-registrations.sql` first, then continue.
2. `supbase/platform-v2.sql` — profiles, roles, games, creator apps, user_id on registrations, owner-only registration reads, public announcement reads
3. `supbase/fixtures.sql` — matches, result submissions, standings
4. `supbase/shop-orders.sql` — EFT shop orders, proof records, fulfilment and refund tracking
5. `supbase/partnerships.sql` — partnership/sponsorship enquiry CRM and contact history
6. Optional: `supbase/seed-demo.sql` — sample open tournament for testing

**Auth settings**

- Authentication → Providers → Email enabled  
- URL configuration: Site URL = your Vercel domain  
- Redirect URLs: `https://YOUR-DOMAIN/**` and `http://localhost:3000/**`  

**Storage**

- Bucket `payment-proofs` is created by schema.sql (private)  

**Grant owner access** (after first signup):

```sql
-- Replace with your auth user UUID from Authentication → Users
INSERT INTO public.user_roles (user_id, role)
VALUES ('YOUR-UUID', 'superadmin')
ON CONFLICT DO NOTHING;
```

The Admin Control Centre and its API routes require a verified Supabase session with this role. Do not configure or send a shared admin key.

## 2. Vercel environment variables

| Variable | Required |
|----------|----------|
| `SUPABASE_URL` | Yes |
| `SUPABASE_SERVICE_ROLE_KEY` | Yes (server only) |
| `PAYFAST_MERCHANT_ID` | Required — PayFast merchant ID |
| `PAYFAST_MERCHANT_KEY` | Required — PayFast merchant key |
| `PAYFAST_PASSPHRASE` | Recommended — same as PayFast dashboard |
| `PAYFAST_SANDBOX` | Optional `true` for sandbox |
| `SITE_URL` | Required — e.g. https://www.nxtgg.online |
| `NXT_BANK_NAME` | Deprecated (EFT removed) |
| `NXT_BANK_ACCOUNT_NAME` | EFT display |
| `NXT_BANK_ACCOUNT_NUMBER` | EFT display |
| `NXT_BANK_BRANCH_CODE` | EFT display |
| `RESEND_API_KEY` | Optional email notifications for enquiries, proofs and order updates |
| `RESEND_FROM` | Optional verified Resend sender |
| `NXT_INQUIRY_EMAIL` | Optional enquiry notification recipient |

Redeploy after setting variables.

## 3. Frontend keys

In `app.js`, confirm:

- `SUPABASE_URL` matches your project  
- `SUPABASE_ANON_KEY` is the **anon/public** key (not service role)  

## 4. Smoke test (in order)

1. Open homepage — featured tournaments load or empty state  
2. Register player account → email verify if required → login  
3. Confirm dashboard sections load and a player sees only their own linked registrations
4. Open tournament → Register (must be signed in) → complete form
5. Free event → status paid on dashboard
6. Paid entry → PayFast redirect → ITN marks registration paid
7. Shop order → PayFast redirect → ITN marks order paid → fulfilment/tracking in admin.
8. All paid flows use PayFast only. EFT and proof upload have been removed.
9. Creator apply → admin approve → creator dashboard → create tournament → open
10. Add fixture → player submits result → organiser reviews → standings update

## Feature boundaries

- Enquiries are stored in Supabase even if Resend is not configured; email is notification-only.
- Shop refunds are status tracking only. Process the actual refund through the payment provider/bank before marking an order refunded.
- PayFast is live for tournament entry fees and shop checkout via `/api/payfast`.
- The shop catalog and prices are server-authoritative in `api/_lib/shop-catalog.js`; update that catalog when products/prices change.
- No live Supabase migration, Vercel deployment, or provider transaction has been performed as part of this code work.

## 5. Security reminders

- Never put service role key in HTML/JS  
- Never commit `.env` with secrets  
- Admin API authorization is enforced server-side with the verified Supabase `superadmin` role.

## 6. Git / Vercel

Push the contents of the `NXT/` folder as the repository root (so `index.html` is at root).  
Vercel project: Framework Preset **Other**, output the root.
'''
