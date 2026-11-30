import { CheckoutDismissedError, PaymentFailedError, useRazorpay } from '@razorpay-js/react';
import { useState } from 'react';
import { createOrder, verifyPayment } from './api.js';

const AMOUNT_PAISE = 49900; // ₹499.00

// idle → working → success | cancelled | failed | error
const IDLE = { kind: 'idle' };

export default function App() {
  const { isReady, status, error: loadError, openCheckout } = useRazorpay();
  const [result, setResult] = useState(IDLE);
  const working = result.kind === 'working';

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

      <button onClick={pay} disabled={!isReady || working}>
        {working ? result.step : 'Pay now'}
      </button>

      {status === 'loading' && <p className="muted">Loading Razorpay Checkout…</p>}
      {status === 'error' && (
        <p role="alert" className="error">
          Could not load Razorpay Checkout: {loadError?.message}
        </p>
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
