import { test } from 'node:test';
import assert from 'node:assert/strict';

process.env.STRIPE_SECRET_KEY ??= 'sk_test_offline_placeholder';
const { default: checkout } = await import('../netlify/functions/create-checkout-session.mjs');

const post = (body) => new Request('http://localhost/', {
  method: 'POST', body: JSON.stringify(body), headers: { 'content-type': 'application/json' },
});

test('refuses products that are not in the catalog', async () => {
  const res = await checkout(post({ lookupKey: 'free_stuff' }));
  assert.equal(res.status, 400);
});

test('refuses GET', async () => {
  const res = await checkout(new Request('http://localhost/'));
  assert.equal(res.status, 405);
});
