# RE Entertainment | Launch live checkout

**Live checkout is off.** The connected Supabase project already has the live order and stock migration. No live key has been entered, no live payment has been attempted, and the current build has not been published. Follow these steps yourself when the owner is ready; no code changes are needed on the connected setup.

## 1. Prepare Paystack and the published address

1. In the owner’s Paystack account, confirm the South African business is approved for live payments, can charge in ZAR and has the correct settlement bank account. In [API Keys & Webhooks](https://support.paystack.com/en/articles/2123458), use the **Live** section. Set the live webhook URL to `https://reentertainment.runable.site/api/webhooks/paystack`. If the dashboard offers only one live webhook URL and another integration already uses it, coordinate that change before replacing it.
2. In Supabase **Authentication → URL Configuration**, confirm the site URL is `https://reentertainment.runable.site` and the exact `/sign-in` and `/admin` URLs on that origin are allowlisted. If Google OAuth is still in testing, make it available to customers and verify sign-in with a non-admin account. If offering email sign-up, set up [custom SMTP in Supabase](https://supabase.com/docs/guides/auth/auth-smtp) and test signup confirmation and password reset with an outside address. Default Supabase email delivery is not for a public customer base.
3. In `/admin` → **Products**, confirm real selling prices and available stock **for each size**. Only confirmed, in-stock designs show **Buy now**. Keep zero stock for unavailable sizes. Confirm that the public address and phone below are owner-approved, and review the checkout disclosures and [ECTA sections 43–44](https://www.gov.za/sites/default/files/gcis_document/201409/a25-02.pdf) before launch.

## 2. Enter the three required values and publish

Add these to the root `.env` used by the Runable build. If your deployment exposes separate server environment settings, set the same values there. Do not put the key into customer-facing settings, the repository, chat, or any `VITE_` variable.

| Server setting | What to enter |
|---|---|
| `PAYSTACK_LIVE_SECRET_KEY` | The real Paystack **Live Secret Key** beginning `sk_live_`. The blank slot is intentional; the test key cannot accept real money. |
| `STORE_SELLER_ADDRESS` | Reaoboka Thubela’s actual public business street address, suburb/city and postcode. Use quotes around the full value in `.env`. This is also the published returns address unless you set `STORE_RETURNS_ADDRESS` separately. |
| `STORE_SELLER_PHONE` | The public South African business phone, all digits (local `0…`) or `+27…` with no spaces. |

Keep the existing Supabase settings. Leave `STORE_LIVE_ORIGIN` at `https://reentertainment.runable.site` or omit it. If changing domain, use its exact HTTPS origin with no trailing slash, and update the Paystack webhook and Supabase auth redirects to match. The app handles the Paystack return URL and does not need a Paystack public key. Use **Publish** in Runable after saving. Waiting for the owner? Leave the live settings blank; approved test users can still use Test Mode if configured.

## 3. Verify the first live order

- On the published site, use a separate verified customer account. Confirm that an in-stock product shows **Buy now**, the checkout has no Test Mode label, and the seller contact and return details are correct. The review should show the item, size, delivery address and full ZAR total before Paystack opens.
- If the owner chooses to make a small real purchase, check the exact amount before paying. After payment, confirm a Paystack `charge.success` webhook reached your published URL and received HTTP 200, stock for the size fell once, and `/admin` → **Orders → Live orders** shows **Payment verified** with delivery details. Check this without relying on the customer's browser returning from Paystack. The customer can also check status from **Your orders**. Test orders are separate and must not be fulfilled.
- If a live payment is delayed, use **Check with Paystack** on the order. The server compares the reference, amount, ZAR currency and live mode before clearing payment. If a 30-minute stock hold expired and stock is no longer available, payment is flagged for review rather than overselling. Contact the buyer and handle any refund in the [Paystack Dashboard](https://support.paystack.com/en/articles/2130882); refunds are not automated here. Keep a record in Paystack. Use **Mark delivered** only after the item reaches the buyer. There are no automatic order emails; the signed-in order history is the customer record.

**Delivery:** Owner delivery nationwide, Monday through Thursday, 12:00–16:00. Allow up to 48 hours during delivery days. R50 for postcodes **7455** and **7750** in the Western Cape, R100 elsewhere in South Africa. No VAT charged; no PAXI. Support and returns: `reeentertainment@gmail.com`.

**Pause new sales:** Set `STORE_PAUSE_LIVE_CHECKOUT=true` and republish. Keep the key and webhook in place so already-issued Paystack sessions can still settle and be reconciled. To reopen, remove this setting or set it to `false`, then republish.
