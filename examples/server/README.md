# Example server

A small order and payment-verification API for the razorpay-js example apps. The React + Vite, React
Router and TanStack Router examples call it. (The Next.js example has its own route handlers.)

It uses [Hono](https://hono.dev) and the official [`razorpay`](https://www.npmjs.com/package/razorpay)
Node SDK. Never put your key secret in browser code: creating orders and verifying signatures must
happen on a server like this one.

## Run it

1. Get **test mode** keys from the
   [Razorpay Dashboard](https://dashboard.razorpay.com/app/website-app-settings/api-keys).
2. Copy the env file and fill in the keys:
   ```bash
   cp examples/server/.env.example examples/server/.env
   ```
3. Start the server from the repo root:
   ```bash
   pnpm --filter @razorpay-js/example-server dev
   ```
   It listens on <http://localhost:8787> and restarts when you edit `src/`.

Node 22.18 or later runs the TypeScript directly, so there is no build step.

## Environment variables

| Variable              | Required | Default                     | Description                                |
| --------------------- | -------- | --------------------------- | ------------------------------------------ |
| `RAZORPAY_KEY_ID`     | Yes      |                             | Test key ID (`rzp_test_…`)                 |
| `RAZORPAY_KEY_SECRET` | Yes      |                             | Test key secret. Keep it on the server     |
| `PORT`                | No       | `8787`                      | Port to listen on                          |
| `CORS_ORIGINS`        | No       | any `http://localhost` port | Comma-separated origins allowed to call it |

## API

### `POST /orders`

Creates a Razorpay order.

```jsonc
// Request
{ "amount": 50000, "currency": "INR", "receipt": "receipt_1", "notes": { "plan": "pro" } }

// 200 response
{ "id": "order_Nxxxxxxxxxxxxx", "amount": 50000, "currency": "INR", "keyId": "rzp_test_xxxxxxxxxxxxxx" }
```

- `amount` (required) is in the currency's smallest unit: 50000 paise is ₹500. The minimum is 100.
- `currency` defaults to `INR`. `receipt` and `notes` are optional.
- `keyId` is your public key ID, so the app can pass it straight to Checkout as `key`.
- Invalid input returns `400`. A Razorpay API error returns `502` with its description.

> [!WARNING]
> This example takes the amount from the client so you can try any amount. A real store must work
> out the amount on the server, for example from the cart or a product ID. Otherwise a customer
> can pay whatever they like.

### `POST /verify`

Checks the signature that Checkout returns after a successful payment.

```jsonc
// Request: the object Checkout passes to your success handler
{
  "razorpay_order_id": "order_Nxxxxxxxxxxxxx",
  "razorpay_payment_id": "pay_Nxxxxxxxxxxxxx",
  "razorpay_signature": "9ef4dffbfd84f1318f6739a3ce19f9d85851857ae648f114332d8401e0949a3d"
}

// 200 response
{ "verified": true, "orderId": "order_Nxxxxxxxxxxxxx", "paymentId": "pay_Nxxxxxxxxxxxxx" }

// 400 response
{ "verified": false, "error": "Signature does not match." }
```

The signature is the HMAC-SHA256 of `order_id|payment_id`, keyed with your key secret
([Razorpay docs](https://razorpay.com/docs/payments/server-integration/nodejs/integration-steps/#verify-payment-signature)).
Only treat a payment as successful after this check passes. A real store would then mark the order as
paid in its database, and also listen for
[webhooks](https://razorpay.com/docs/webhooks/) in case the customer closes the page first.

### `GET /`

Health check. Returns `{ "ok": true }`.

## Using it from an example app

```tsx
import { useRazorpay } from '@razorpay-js/react';

const API = 'http://localhost:8787';

function PayButton() {
  const { isReady, openCheckout } = useRazorpay();

  async function pay() {
    const order = await fetch(`${API}/orders`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ amount: 50000 }),
    }).then((res) => res.json());

    const payment = await openCheckout({
      key: order.keyId,
      order_id: order.id,
      amount: order.amount,
      currency: order.currency,
      name: 'Example store',
    });

    const result = await fetch(`${API}/verify`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payment),
    }).then((res) => res.json());
    // result.verified === true
  }

  return (
    <button disabled={!isReady} onClick={pay}>
      Pay ₹500
    </button>
  );
}
```

## Tests

```bash
pnpm --filter @razorpay-js/example-server test
```

The tests use a fake orders API, so they need no keys and make no network calls.
