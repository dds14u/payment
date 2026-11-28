// Creates the sample products and prices in your Stripe sandbox. Safe to run more than once:
// it skips any lookup key that already exists. Run with: npm run seed
import Stripe from 'stripe';

const key = process.env.STRIPE_SECRET_KEY;
if (!key || key.includes('_live_')) {
  console.error('Set STRIPE_SECRET_KEY to a sandbox (test) key first.');
  process.exit(1);
}
const stripe = new Stripe(key);

// One Product per plan; monthly and yearly are billing variants of the same Pro plan.
const catalog = [
  { product: 'Starter kit', description: 'A one-time sample purchase.', prices: [
    { lookup_key: 'starter_kit_one_time', unit_amount: 2500 },
  ] },
  { product: 'Pro plan', description: 'A sample subscription.', prices: [
    { lookup_key: 'pro_monthly', unit_amount: 1000, recurring: { interval: 'month' } },
    { lookup_key: 'pro_yearly', unit_amount: 10000, recurring: { interval: 'year' } },
  ] },
];

for (const item of catalog) {
  const keys = item.prices.map((p) => p.lookup_key);
  const existing = await stripe.prices.list({ lookup_keys: keys, limit: 10 });
  const have = new Set(existing.data.map((p) => p.lookup_key));
  const missing = item.prices.filter((p) => !have.has(p.lookup_key));
  if (!missing.length) {
    console.log(`${item.product}: already set up`);
    continue;
  }
  const product = existing.data[0]?.product
    ?? (await stripe.products.create({ name: item.product, description: item.description })).id;
  for (const p of missing) {
    await stripe.prices.create({ product, currency: 'usd', ...p });
    console.log(`${item.product}: created ${p.lookup_key}`);
  }
}
