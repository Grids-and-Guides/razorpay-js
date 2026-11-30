# React + Vite example

A minimal single-page app that takes a Razorpay payment in **test mode** with
[`useRazorpay()`](../../packages/react) from `@razorpay-js/react`. It talks to the shared
[example server](../server), which creates orders and verifies payment signatures.

## What it shows

1. **Pay now** creates an order with `POST /orders`.
2. `openCheckout()` from `useRazorpay()` opens Razorpay Checkout.
3. After a successful payment, the app calls `POST /verify` and shows the verified result.
4. Errors are handled separately:
   - `CheckoutDismissedError` (the customer closed Checkout): "Payment cancelled".
   - `PaymentFailedError` (the payment failed): shows the failure reason.
   - Anything else (server unreachable, signature mismatch, `checkout.js` could not load): a generic message.

The code is in [`src/App.tsx`](src/App.tsx) (the flow) and [`src/api.ts`](src/api.ts) (typed server calls).
It is written in TypeScript, so `openCheckout({...})` and the error classes are fully typed.
If `checkout.js` fails to load, the app shows the error with a **Try again** button.

## Run it

You need Node.js 22+ and pnpm (`corepack enable`). From the repository root:

```bash
pnpm install
pnpm build          # the example uses the built @razorpay-js/react package
```

1. **Start the server.** Follow [`examples/server/README.md`](../server/README.md): copy its `.env.example`
   to `.env`, add your test-mode keys (`rzp_test_…`), then start it. It listens on
   `http://localhost:8787`.
2. **Start the client** (optional config: `cp examples/react-vite/.env.example examples/react-vite/.env`):

   ```bash
   pnpm --filter @razorpay-js/example-react-vite dev
   ```

3. Open <http://localhost:5173> and click **Pay now**.

## Configuration

| Variable       | Default                 | Purpose                                 |
| -------------- | ----------------------- | --------------------------------------- |
| `VITE_API_URL` | `http://localhost:8787` | Base URL of the example server (client) |

The Razorpay **key secret never reaches the browser**: the server holds it. The public key id is
returned with each order, so the client needs no Razorpay keys of its own.

Checkout is opened with demo `prefill` details (name, email, phone) so it doesn't ask for them. In a
real app, pass the logged-in customer's details there.

## Try each outcome

Use Razorpay's [test card and UPI details](https://razorpay.com/docs/payments/payments/test-card-details/):

- **Success:** pay with a test card, then see "Payment verified".
- **Cancelled:** close Checkout without paying.
- **Failed:** use a failing test card or UPI id, then close Checkout.
