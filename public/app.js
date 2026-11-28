const errorBox = document.getElementById('error');

async function post(path, body) {
  const res = await fetch(`/.netlify/functions/${path}`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(body),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok || !data.url) throw new Error(data.error || 'Something went wrong');
  return data.url;
}

async function go(button, path, body) {
  errorBox.textContent = '';
  button.disabled = true;
  try {
    window.location.assign(await post(path, body));
  } catch (err) {
    errorBox.textContent = err.message;
    button.disabled = false;
  }
}

// Pricing page: each button sends only a lookup key; the server sets the price.
for (const button of document.querySelectorAll('[data-lookup-key]')) {
  button.addEventListener('click', () => go(button, 'create-checkout-session', { lookupKey: button.dataset.lookupKey }));
}

const params = new URLSearchParams(window.location.search);
if (params.get('canceled')) document.getElementById('canceled')?.removeAttribute('hidden');

// Success page: open the customer portal for this purchase.
const portal = document.getElementById('portal');
if (portal) {
  const sessionId = params.get('session_id');
  if (!sessionId) portal.disabled = true;
  portal.addEventListener('click', () => go(portal, 'create-portal-session', { sessionId }));
}
