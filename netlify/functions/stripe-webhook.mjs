import { stripe, json } from '../../lib/stripe.mjs';

// Stripe tells us what happened here. This, not the success page, is where orders and
// subscription access are granted, because a customer may pay and never load that page.
export default async (req) => {
  if (req.method !== 'POST') return json(405, { error: 'Method not allowed' });

  const secret = process.env.STRIPE_WEBHOOK_SECRET;
  if (!secret) {
    console.error('STRIPE_WEBHOOK_SECRET is not set');
    return json(500, { error: 'Webhook not configured' });
  }

  // The signature covers the exact raw bytes, so read the body as text before any parsing.
  const payload = await req.text();
  const signature = req.headers.get('stripe-signature');

  let event;
  try {
    event = stripe().webhooks.constructEvent(payload, signature, secret);
  } catch (err) {
    console.warn('Rejected webhook with a bad signature:', err.message);
    return json(400, { error: 'Invalid signature' });
  }

  try {
    await handleEvent(event);
  } catch (err) {
    // A 500 makes Stripe retry the event later.
    console.error(`Handling ${event.type} ${event.id} failed:`, err.message);
    return json(500, { error: 'Handler failed' });
  }
  return json(200, { received: true });
};

// Stripe can deliver the same event more than once. A real app stores processed event IDs
// in its database; this in-memory set only covers repeats within one warm function instance.
const seen = new Set();

export async function handleEvent(event, record = defaultRecord) {
  if (seen.has(event.id)) return 'duplicate';
  const obj = event.data.object;
  let result = 'ignored';

  switch (event.type) {
    case 'checkout.session.completed':
    case 'checkout.session.async_payment_succeeded':
      // Some payment methods complete the session before the money arrives.
      // Fulfil only once the session is paid (or needs no payment, like a free trial).
      if (obj.payment_status !== 'unpaid') {
        await record('fulfil_checkout', {
          session: obj.id, customer: obj.customer, mode: obj.mode,
          subscription: obj.subscription, payment_status: obj.payment_status,
        });
        result = 'fulfilled';
      } else {
        result = 'awaiting_payment';
      }
      break;
    case 'checkout.session.async_payment_failed':
      await record('checkout_payment_failed', { session: obj.id, customer: obj.customer });
      result = 'payment_failed';
      break;

    case 'customer.subscription.created':
    case 'customer.subscription.updated':
    case 'customer.subscription.deleted':
      // Grant access while status is active or trialing; remove it otherwise.
      await record('subscription_status', {
        subscription: obj.id, customer: obj.customer, status: obj.status,
        cancel_at_period_end: obj.cancel_at_period_end,
      });
      result = 'subscription_synced';
      break;

    case 'invoice.paid':
      await record('invoice_paid', { invoice: obj.id, customer: obj.customer });
      result = 'invoice_paid';
      break;
    case 'invoice.payment_failed':
      // Stripe retries automatically (Smart Retries). Tell the customer to update their card.
      await record('invoice_payment_failed', { invoice: obj.id, customer: obj.customer });
      result = 'invoice_failed';
      break;

    case 'charge.refunded':
    case 'charge.dispute.created':
    case 'radar.early_fraud_warning.created':
      // Risk events: review the related customer and decide whether to pause access.
      await record('risk_event', { type: event.type, object: obj.id, customer: obj.customer ?? null });
      result = 'risk_flagged';
      break;
  }

  seen.add(event.id);
  return result;
}

async function defaultRecord(kind, data) {
  // Replace with writes to your database once the site has one.
  console.log(`[stripe] ${kind}`, JSON.stringify(data));
}
