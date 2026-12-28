# Next.js App Router example

A minimal Next.js App Router app that takes a Razorpay payment in **test mode** using
[`useRazorpay()`](../../packages/react) from `@razorpay-js/react` and server-side route handlers
for order creation and HMAC-SHA256 signature verification.

[![Open in StackBlitz](https://developer.stackblitz.com/img/open_in_stackblitz.svg)](https://stackblitz.com/github/Grids-and-Guides/razorpay-js/tree/develop/examples/nextjs)

## What it shows

1. **Pay now** in [`PayButton.tsx`](src/components/PayButton.tsx) calls `POST /api/orders`
   ([`src/app/api/orders/route.ts`](src/app/api/orders/route.ts)) to create an order on the server.
2. `openCheckout()` from `useRazorpay()` opens Razorpay Checkout in the browser.
3. After a successful payment, the client calls `POST /api/verify`
   ([`src/app/api/verify/route.ts`](src/app/api/verify/route.ts)), which verifies the signature
   with `crypto.timingSafeEqual` using your `RAZORPAY_KEY_SECRET`.
4. Errors are handled separately:
   - `CheckoutDismissedError` (the customer closed Checkout): "Payment cancelled".
   - `PaymentFailedError` (the payment failed): shows the failure reason.
   - Anything else (missing env vars, server error, signature mismatch, `checkout.js` failed to load): a clear error message.

The shared server helpers (env loading, client creation, and signature verification) live in
[`src/lib/razorpay.ts`](src/lib/razorpay.ts) and follow the same contract as
[`examples/server`](../server).

## Run it

You need Node.js 22+ and pnpm (`corepack enable`). From the repository root:

```bash
pnpm install
pnpm build          # the example uses the built @razorpay-js/react package
```

1. Copy `.env.example` to `.env.local` and add your test-mode keys (`rzp_test_…`):

   ```bash
   cp examples/nextjs/.env.example examples/nextjs/.env.local
   ```

2. Start the Next.js dev server:

   ```bash
   pnpm --filter @razorpay-js/example-nextjs dev
   ```

3. Open <http://localhost:3000> and click **Pay now**.

## Configuration

| Variable              | Required | Purpose                                             |
| --------------------- | -------- | --------------------------------------------------- |
| `RAZORPAY_KEY_ID`     | Yes      | Test/live key id (returned with each created order) |
| `RAZORPAY_KEY_SECRET` | Yes      | Server-only secret used to create & verify payments |

The Razorpay **key secret never reaches the browser**: only the route handlers read it. The public
key id is returned by `POST /api/orders`, so no `NEXT_PUBLIC_*` variable is needed.

Checkout is opened with demo `prefill` details (name, email, phone) so it doesn't ask for them. In a
real app, pass the logged-in customer's details there.

## Try each outcome

Use Razorpay's [test card and UPI details](https://razorpay.com/docs/payments/payments/test-card-details/):

- **Success:** pay with a test card, then see "Payment verified".
- **Cancelled:** close Checkout without paying.
- **Failed:** use a failing test card or UPI id, then close Checkout.
