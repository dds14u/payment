import Stripe from 'stripe';

// One Stripe client per function instance. The key comes from the environment only,
// never from the repo or the browser.
let client;
export function stripe() {
  if (!client) {
    const key = process.env.STRIPE_SECRET_KEY;
    if (!key) throw new Error('STRIPE_SECRET_KEY is not set');
    client = new Stripe(key);
  }
  return client;
}

// The only prices the page may sell. The browser sends a lookup key, and the server
// decides what it costs, so nobody can change a price from devtools.
export const CATALOG = {
  starter_kit_one_time: { mode: 'payment' },
  pro_monthly: { mode: 'subscription' },
  pro_yearly: { mode: 'subscription' },
};

export function siteUrl() {
  return (process.env.SITE_URL || process.env.URL || 'http://localhost:8888').replace(/\/$/, '');
}

export function json(status, body) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json' },
  });
}
