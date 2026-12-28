'use client';

import {
  CheckoutDismissedError,
  PaymentFailedError,
  useRazorpay,
  type RazorpaySuccessResponse,
} from '@razorpay-js/react';
import { useState } from 'react';

const AMOUNT_PAISE = 49900; // ₹499.00

interface OrderResponse {
  id: string;
  amount: number;
  currency: string;
  keyId: string;
}

interface VerifyResponse {
  verified: boolean;
  orderId: string;
  paymentId: string;
}

type Result =
  | { kind: 'idle' }
  | { kind: 'working'; step: string }
  | { kind: 'success'; verified: VerifyResponse }
  | { kind: 'cancelled' }
  | { kind: 'failed'; reason: string }
  | { kind: 'error'; message: string };

async function postJson<T>(url: string, body: unknown): Promise<T> {
  const response = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  const data = (await response.json().catch(() => ({}))) as T & { error?: string };
  if (!response.ok) {
    throw new Error(data.error ?? `Request failed (${response.status}).`);
  }
  return data;
}

export function PayButton() {
  const { isReady, status, error: loadError, load, openCheckout } = useRazorpay();
  const [result, setResult] = useState<Result>({ kind: 'idle' });

  async function pay() {
    setResult({ kind: 'working', step: 'Creating order…' });
    try {
      const order = await postJson<OrderResponse>('/api/orders', { amount: AMOUNT_PAISE });

      setResult({ kind: 'working', step: 'Waiting for payment…' });
      const response: RazorpaySuccessResponse = await openCheckout({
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
      const verified = await postJson<VerifyResponse>('/api/verify', response);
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
    <>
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
    </>
  );
}
