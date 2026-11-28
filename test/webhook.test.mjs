import { test } from 'node:test';
import assert from 'node:assert/strict';
import Stripe from 'stripe';

process.env.STRIPE_SECRET_KEY ??= 'sk_test_offline_placeholder';
process.env.STRIPE_WEBHOOK_SECRET = 'whsec_test_secret';

const { default: webhook, handleEvent } = await import('../netlify/functions/stripe-webhook.mjs');
const stripe = new Stripe('sk_test_offline_placeholder');

function signedRequest(event, secret = process.env.STRIPE_WEBHOOK_SECRET) {
  const payload = JSON.stringify(event);
  const header = stripe.webhooks.generateTestHeaderString({ payload, secret });
  return new Request('http://localhost/.netlify/functions/stripe-webhook', {
    method: 'POST', body: payload, headers: { 'stripe-signature': header },
  });
}

const evt = (id, type, object) => ({ id, type, object: 'event', data: { object } });

test('accepts a correctly signed event', async () => {
  const res = await webhook(signedRequest(evt('evt_1', 'invoice.paid', { id: 'in_1', customer: 'cus_1' })));
  assert.equal(res.status, 200);
});

test('rejects a bad signature', async () => {
  const res = await webhook(signedRequest(evt('evt_2', 'invoice.paid', { id: 'in_2' }), 'whsec_wrong'));
  assert.equal(res.status, 400);
});

test('fulfils a paid checkout once, even if Stripe sends it twice', async () => {
  const calls = [];
  const record = async (kind, data) => calls.push(kind);
  const e = evt('evt_3', 'checkout.session.completed', { id: 'cs_1', payment_status: 'paid', mode: 'payment' });
  assert.equal(await handleEvent(e, record), 'fulfilled');
  assert.equal(await handleEvent(e, record), 'duplicate');
  assert.deepEqual(calls, ['fulfil_checkout']);
});

test('waits on an unpaid (delayed) checkout, then fulfils on async success', async () => {
  const calls = [];
  const record = async (kind) => calls.push(kind);
  assert.equal(await handleEvent(evt('evt_4', 'checkout.session.completed', { id: 'cs_2', payment_status: 'unpaid' }), record), 'awaiting_payment');
  assert.equal(await handleEvent(evt('evt_5', 'checkout.session.async_payment_succeeded', { id: 'cs_2', payment_status: 'paid' }), record), 'fulfilled');
  assert.deepEqual(calls, ['fulfil_checkout']);
});

test('syncs subscription status changes', async () => {
  const seen = [];
  const record = async (kind, data) => seen.push([kind, data.status]);
  await handleEvent(evt('evt_6', 'customer.subscription.updated', { id: 'sub_1', customer: 'cus_1', status: 'past_due' }), record);
  assert.deepEqual(seen, [['subscription_status', 'past_due']]);
});
