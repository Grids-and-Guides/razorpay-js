import type { RazorpaySuccessResponse } from '@razorpay-js/react';

const API_URL: string = import.meta.env.VITE_API_URL ?? 'http://localhost:8787';

/** What `POST /orders` returns. `amount` is in paise. */
export interface Order {
  id: string;
  amount: number;
  currency: string;
  /** Public key id. Safe to use in the browser. */
  keyId: string;
}

/** What `POST /verify` returns when the signature matches. */
export interface VerifyResult {
  verified: boolean;
  orderId: string;
  paymentId: string;
}

async function post<T>(path: string, body: unknown): Promise<T> {
  let response: Response;
  try {
    response = await fetch(`${API_URL}${path}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });
  } catch {
    throw new Error(`Could not reach the example server at ${API_URL}. Is it running?`);
  }
  const data = (await response.json().catch(() => ({}))) as T & { error?: string };
  if (!response.ok) throw new Error(data.error ?? `Request failed (${response.status}).`);
  return data;
}

/** Creates an order. `amount` is in paise. */
export const createOrder = (amount: number): Promise<Order> => post<Order>('/orders', { amount });

/** Asks the server to check the signature Checkout returned. */
export const verifyPayment = (checkoutResponse: RazorpaySuccessResponse): Promise<VerifyResult> =>
  post<VerifyResult>('/verify', checkoutResponse);
