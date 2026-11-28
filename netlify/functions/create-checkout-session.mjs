import { stripe, CATALOG, siteUrl, json } from '../../lib/stripe.mjs';

// Tags these sessions in the Dashboard so this flow can be compared with later ones.
const INTEGRATION_ID = 'payment-sample-page-qfmtrbzk';

export default async (req) => {
  if (req.method !== 'POST') return json(405, { error: 'Method not allowed' });

  let lookupKey;
  try {
    ({ lookupKey } = await req.json());
  } catch {
    return json(400, { error: 'Expected a JSON body' });
  }
  const item = CATALOG[lookupKey];
  if (!item) return json(400, { error: 'Unknown product' });

  try {
    const { data } = await stripe().prices.list({ lookup_keys: [lookupKey], active: true, limit: 1 });
    const price = data[0];
    if (!price) return json(500, { error: `No active price with lookup key ${lookupKey}. Run npm run seed.` });

    const base = siteUrl();
    const params = {
      mode: item.mode,
      line_items: [{ price: price.id, quantity: 1 }],
      // No payment_method_types: Stripe picks the best methods from your Dashboard settings.
      success_url: `${base}/success.html?session_id={CHECKOUT_SESSION_ID}`,
      cancel_url: `${base}/?canceled=1`,
      integration_identifier: INTEGRATION_ID,
    };
    // One-time buyers get a Customer too, so they can open the billing portal for receipts.
    if (item.mode === 'payment') params.customer_creation = 'always';

    const session = await stripe().checkout.sessions.create(params);
    return json(200, { url: session.url });
  } catch (err) {
    console.error('Checkout Session failed:', err.type, err.code, err.message);
    return json(500, { error: 'Could not start checkout' });
  }
};
