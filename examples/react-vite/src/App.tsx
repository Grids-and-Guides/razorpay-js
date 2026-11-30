import { CheckoutDismissedError, PaymentFailedError, useRazorpay } from '@razorpay-js/react';
import { useState } from 'react';
import { createOrder, verifyPayment, type VerifyResult } from './api';

const AMOUNT_PAISE = 49900; // ₹499.00

type Result =
  | { kind: 'idle' }
  | { kind: 'working'; step: string }
  | { kind: 'success'; verified: VerifyResult }
  | { kind: 'cancelled' }
  | { kind: 'failed'; reason: string }
  | { kind: 'error'; message: string };

export default function App() {
  const { isReady, status, error: loadError, load, openCheckout } = useRazorpay();
  const [result, setResult] = useState<Result>({ kind: 'idle' });

  async function pay() {
    setResult({ kind: 'working', step: 'Creating order…' });
    try {
      const order = await createOrder(AMOUNT_PAISE);

      setResult({ kind: 'working', step: 'Waiting for payment…' });
      const response = await openCheckout({
        key: order.keyId,
        order_id: order.id,
        amount: order.amount,
        currency: order.currency,
        name: 'razorpay-js example',
        description: 'Test payment',
        // Demo values so Checkout doesn't ask for contact details. A real app passes the
        // logged-in customer's details here.
        prefill: { name: 'Test Customer', email: 'test@example.com', contact: '+919999999999' },
      });

      setResult({ kind: 'working', step: 'Verifying payment…' });
      const verified = await verifyPayment(response);
      setResult({ kind: 'success', verified });
    } catch (err) {
      if (err instanceof CheckoutDismissedError) {
        setResult({ kind: 'cancelled' });
      } else if (err instanceof PaymentFailedError) {
        setResult({ kind: 'failed', reason: err.message });
      } else {
        setResult({ kind: 'error', message: err instanceof Error ? err.message : String(err) });
      }
    }
  }

  return (
    <main className="card">
      <h1>razorpay-js</h1>
      <p className="muted">React + Vite example · test mode</p>

      <p className="amount">₹{(AMOUNT_PAISE / 100).toFixed(2)}</p>

      <button onClick={() => void pay()} disabled={!isReady || result.kind === 'working'}>
        {result.kind === 'working' ? result.step : 'Pay now'}
      </button>

      {status === 'loading' && <p className="muted">Loading Razorpay Checkout…</p>}
      {status === 'error' && (
        <div role="alert" className="box error">
          <p>Could not load Razorpay Checkout: {loadError?.message}</p>
          {/* load() also retries after an error; the hook already records the failure. */}
          <button onClick={() => void load().catch(() => undefined)}>Try again</button>
        </div>
      )}

      {result.kind === 'success' && (
        <section role="status" className="box success">
          <h2>Payment verified ✓</h2>
          <dl>
            <dt>Order</dt>
            <dd>{result.verified.orderId}</dd>
            <dt>Payment</dt>
            <dd>{result.verified.paymentId}</dd>
          </dl>
        </section>
      )}
      {result.kind === 'cancelled' && (
        <p role="status" className="box warn">
          Payment cancelled
        </p>
      )}
      {result.kind === 'failed' && (
        <p role="alert" className="box error">
          Payment failed: {result.reason}
        </p>
      )}
      {result.kind === 'error' && (
        <p role="alert" className="box error">
          Something went wrong: {result.message}
        </p>
      )}
    </main>
  );
}
