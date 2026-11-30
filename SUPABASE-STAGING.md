# RE Entertainment — Supabase and Paystack staging setup

## Current status

- **Live ordering is off.** The checkout and database accept Paystack Test Mode only. The test checkout is also switched off until a staging origin, Cape Town postcode list and tester emails are configured.
- Three migrations are applied to the connected Supabase project. The catalogue has 24 designs and 10 existing product edits. None is confirmed for checkout and there are no orders. Existing edits were preserved, but do not automatically make items orderable.
- The verified Google account `keedcode@gmail.com` is on the admin allowlist. Google and email sign-in are enabled; email confirmation is required; phone authentication is off. Public sign-in and production email delivery still need verification.
- The connected database passed rolled-back checks for restricted access, unconfirmed products, unavailable sizes, changed prices and fees, and two buyers attempting to reserve a single unit. Stock was unchanged. Browser and API checks with mocked payment responses passed, including signature rejection, amount mismatch, and duplicate callback handling. **No Paystack transaction has been created or verified end to end.**

## 1. Prepare a staging site

1. Use **Publish** in the Runable site preview or the Node 24/Vercel setup in `DEPLOY-NODE-VERCEL.md`. Choose a stable HTTPS staging URL, separate from the live shop. Neither `www.reeentertainment.co.za` nor `reeentertainment.mtechlabs.co.za` resolved at the time of testing.
2. The migrations are already applied in the connected project. For a fresh staging project, apply `202611260001_store_catalogue.sql`, `202611300001_store_orders.sql`, then `202611300002_store_product_confirmation.sql` from `supabase/migrations/`. Use your Supabase dashboard login and leave RLS and grants as written.
3. Set up the auth URLs below. As the owner, sign in at `/admin` → **Products**, review the actual selling price and stock for each size, and tick the confirmation box before saving. Start with one product for the test. Keep sizes at zero stock if unavailable.

## 2. Enable Google and grant the owner role
1. Follow [Supabase's Google setup](https://supabase.com/docs/guides/auth/social-sign-in/auth-google) to create a Google Cloud OAuth **Web application** client. Use the callback shown by Supabase (`https://<project-ref>.supabase.co/auth/v1/callback`) as Google's authorized redirect URI. If the OAuth app is in testing mode, add the owner as a test user.
2. Enter the client ID and secret in Supabase **Authentication → Sign In / Providers → Google**. Keep the OAuth secret there, not in Vite or chat.
3. In Supabase **Authentication → URL Configuration**, set the site URL to your staging origin. Add the exact staging URL with `/sign-in` and `/admin` to allowed redirects. Avoid broad wildcards. Use a stable Vercel staging URL for reliable testing.
4. Sign in at `/admin` using the owner's Google account (`keedcode@gmail.com`), which has already been granted access in the connected project. To grant access in a new project, first sign in to create the account, then open **Authentication → Users** and confirm the correct Google identity. Copy its UUID and run this in that project's SQL Editor, replacing the quoted placeholder:

   ```sql
   insert into public.store_admins (user_id)
   values ('<verified-owner-user-uuid>'::uuid)
   on conflict do nothing;
   ```

5. Reload `/admin`. Use a second browser or tab to check that a changed name, price or size stock appears in the catalogue without opening admin. Verify that a normal signed-in account is denied. Grant the builder a separate verified UID only once a distinct account is confirmed.

## 3. Customer email signup and password reset
- Keep the Supabase Email provider and **Confirm email** enabled, and the Phone provider disabled. A recipient phone number is a delivery field only, not an account credential.
- Signup confirmations and password resets return to the allowlisted `/sign-in` URL. In staging, open links in the same browser used to start the request. Test confirmation, sign-in, and reset before launch.
- For customer email delivery, configure [custom SMTP in Supabase](https://supabase.com/docs/guides/auth/auth-smtp). Supabase's default mail service is for testing and is restricted to project organization team addresses. Use a provider such as Resend, verify `reentertainment.co.za`, and confirm the mailbox or reply-to route for `team@reentertainment.co.za`. Keep SMTP credentials in Supabase, not the web app. Order email remains a separate integration.

## 4. Enable and exercise Test Mode

Keep the Paystack secret in Test Mode (`sk_test_…`). The app rejects a live key. Define the following server-only settings on the staging deployment, then redeploy:

| Variable | Value |
|---|---|
| `STORE_TEST_ORIGIN` | Exact public HTTPS staging origin, with no path or trailing slash |
| `STORE_CAPE_TOWN_POSTCODES` | Comma-separated, owner-approved four-digit postcodes eligible for R50 delivery |
| `STORE_TEST_BUYER_EMAILS` | Comma-separated list of approved testers with verified email addresses |

The checkout charges **R50** for a matching postcode in the Western Cape and **R100** elsewhere in South Africa. Delivery is owner-operated, weekdays **12:00–16:00**. No VAT is charged and no PAXI option is offered. No test orders should be fulfilled.

1. Confirm the staging endpoint `/api/webhooks/paystack` is reachable and rejects unsigned requests. In Paystack **Test Mode** only, set the webhook to `https://<staging-host>/api/webhooks/paystack`. Do not set a live webhook here.
2. Sign in as an approved tester, open an owner-confirmed product from `/clothes`, and choose **Try test checkout**. Use fictional delivery details, then check the item, size, delivery fee and ZAR total against the hosted Paystack page. Use only a [Paystack test card](https://paystack.com/docs/payments/test-payments/).
3. After Paystack redirects back to `/checkout`, choose **Check payment status**. Verify that the test payment appears as paid under `/admin` → **Orders**. The redirect itself does not confirm payment: the server checks the reference, amount, currency and Test Mode status directly with Paystack. Check Paystack's event delivery log separately to confirm the webhook was received.
4. Also test a failed payment, an abandoned checkout, a replayed success event, and two accounts competing for the last item. Test inventory holds do not decrement real stock. A tester can find a pending order and resume it if a payment link was saved. Abandoned holds and failed initializations do not automatically clear; do not manually remove a hold without checking the gateway reference `re-test-<order UUID>` first. There is no order email, fulfilment or refunds flow in this version.

## 5. Staging environment

The app also needs `VITE_SUPABASE_URL` and `VITE_SUPABASE_PUBLISHABLE_KEY` (public build-time settings), plus `SUPABASE_SECRET_KEY` and `PAYSTACK_SECRET_KEY` (server only). Do not put either secret behind a `VITE_` prefix. The local root `.env` is Git-ignored. For a direct Node 24 run after building, use `node --env-file=.env --import tsx packages/web/src/node-server.ts` from the repo root.

## Before the first real order

- Complete and record the end-to-end Paystack test, webhook, stock and auth checks above. Verify real confirmation and reset email delivery.
- Confirm the final seller identity and address, delivery lead time and published returns terms. Use `reeentertainment@gmail.com` for support and returns. A short notification window must not override statutory rights. See the [Electronic Communications and Transactions Act](https://www.gov.za/sites/default/files/gcis_document/201409/a25-02.pdf).
- Implement production inventory allocation and reservation expiry with safe handling of late payments, plus order confirmations, fulfilment, customer support and refunds. Verify Paystack merchant onboarding and ZAR settlement. This code is deliberately test-only; replacing the key does **not** turn on live ordering.
