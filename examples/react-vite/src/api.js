const API_URL = import.meta.env.VITE_API_URL ?? 'http://localhost:8787';

async function post(path, body) {
  let response;
  try {
    response = await fetch(`${API_URL}${path}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });
  } catch {
    throw new Error(`Could not reach the example server at ${API_URL}. Is it running?`);
  }
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data.error ?? `Request failed (${response.status}).`);
  return data;
}

/** Creates an order. `amount` is in paise. Resolves with `{ id, amount, currency, keyId }`. */
export const createOrder = (amount) => post('/orders', { amount });

/** Asks the server to check the signature Checkout returned. Resolves with `{ verified, orderId, paymentId }`. */
export const verifyPayment = (checkoutResponse) => post('/verify', checkoutResponse);
