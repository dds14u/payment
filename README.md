# Sample payments page

A plain HTML/JS storefront that takes a one-time payment and a subscription with Stripe Checkout, lets customers manage billing in the Stripe Customer Portal, and records what was paid through a signed webhook. It runs on Netlify, with three Netlify Functions as the only server code. Everything here uses a Stripe **sandbox** (test mode).

```
public/                 static pages (index, success, app.js, styles.css)
netlify/functions/      create-checkout-session, create-portal-session, stripe-webhook
lib/stripe.mjs          shared Stripe client and the list of sellable prices
scripts/seed-catalog.mjs  creates the sample products and prices in your sandbox
test/                   offline tests (no Stripe calls)
```

## 1. Stripe sandbox setup

1. In the Stripe Dashboard, create or open a **sandbox** (recommended over the shared test mode).
2. Create a **restricted key** (`rk_test_...`) under Developers > API keys with: Checkout Sessions write, Customer portal write, Products read, Prices read. Seeding the catalog also needs Products and Prices write.
3. Under Settings > Billing > Customer portal, turn on cancellation, payment method updates and switching between the Pro monthly and yearly prices.

## 2. Run locally

```bash
npm install
npm install -g netlify-cli          # once
brew install stripe/stripe-cli/stripe   # or see docs.stripe.com/stripe-cli
cp .env.example .env                # then fill in your sandbox key
npm run seed                        # creates Starter kit, Pro monthly, Pro yearly
stripe login
npm run listen                      # prints a whsec_... secret; put it in .env as STRIPE_WEBHOOK_SECRET
npm run dev                         # in a second terminal: http://localhost:8888
```

Pay with card `4242 4242 4242 4242`, any future date and any CVC. The `npm run listen` terminal shows each webhook, and the dev server logs a `[stripe] ...` line for each one it handles. Try `4000 0000 0000 0341` on a subscription to see a payment failure later.

## 3. Deploy to Netlify

1. In Netlify, choose Add new project > Import from GitHub and pick this repo. The build settings come from `netlify.toml`.
2. Under Site configuration > Environment variables, add `STRIPE_SECRET_KEY` and `SITE_URL` (your `https://<site>.netlify.app`).
3. In Stripe, Developers > Webhooks > Add endpoint: `https://<site>.netlify.app/.netlify/functions/stripe-webhook` with these events:
   `checkout.session.completed`, `checkout.session.async_payment_succeeded`, `checkout.session.async_payment_failed`, `customer.subscription.created`, `customer.subscription.updated`, `customer.subscription.deleted`, `invoice.paid`, `invoice.payment_failed`, `charge.refunded`, `charge.dispute.created`, `radar.early_fraud_warning.created`.
4. Copy that endpoint's signing secret into Netlify as `STRIPE_WEBHOOK_SECRET`, then redeploy.

## What a real launch still needs

- **A database and user accounts.** The webhook currently logs what it would save. Store orders, each user's Stripe Customer ID and subscription status, and processed event IDs (so repeats are ignored across instances).
- **Portal access from the account page.** The sample finds the customer from the Checkout Session ID on the success page; a real site uses the signed-in user's stored Customer ID.
- **Tax.** If you sell to US or EU customers, set up Stripe Tax and a registration before turning on `automatic_tax`, or no tax is collected.
- **Live mode.** Recreate products, the webhook endpoint and keys in live mode, and use a live restricted key.
