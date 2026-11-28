import { stripe, siteUrl, json } from '../../lib/stripe.mjs';

// Sample-only lookup: finds the customer from the Checkout Session ID on the success page.
// In a real app, use the signed-in user's stored Stripe Customer ID instead.
export default async (req) => {
  if (req.method !== 'POST') return json(405, { error: 'Method not allowed' });

  let sessionId;
  try {
    ({ sessionId } = await req.json());
  } catch {
    return json(400, { error: 'Expected a JSON body' });
  }
  if (typeof sessionId !== 'string' || !sessionId.startsWith('cs_')) {
    return json(400, { error: 'Missing Checkout Session ID' });
  }

  try {
    const session = await stripe().checkout.sessions.retrieve(sessionId);
    if (!session.customer) return json(400, { error: 'This purchase has no customer' });

    const portal = await stripe().billingPortal.sessions.create({
      customer: session.customer,
      return_url: `${siteUrl()}/`,
    });
    return json(200, { url: portal.url });
  } catch (err) {
    console.error('Portal Session failed:', err.type, err.code, err.message);
    return json(500, { error: 'Could not open the billing portal' });
  }
};
