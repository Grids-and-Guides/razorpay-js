import { createHmac, timingSafeEqual } from 'node:crypto';
import Razorpay from 'razorpay';

/** Razorpay's minimum order amount is ₹1 (100 paise). */
export const MIN_AMOUNT = 100;

export interface RazorpayEnv {
  keyId: string;
  keySecret: string;
}

/** Reads Razorpay test/live credentials from server-only environment variables. */
export function getRazorpayEnv(): RazorpayEnv | null {
  const keyId = process.env.RAZORPAY_KEY_ID;
  const keySecret = process.env.RAZORPAY_KEY_SECRET;
  if (!keyId || !keySecret) return null;
  return { keyId, keySecret };
}

/** Creates a Razorpay Node SDK client for server-side route handlers. */
export function createRazorpayClient(env: RazorpayEnv): Razorpay {
  return new Razorpay({ key_id: env.keyId, key_secret: env.keySecret });
}

/**
 * Checks the signature Razorpay Checkout returns after a successful payment:
 * HMAC-SHA256 of `${order_id}|${payment_id}` with the key secret, as lowercase hex.
 * https://razorpay.com/docs/payments/server-integration/nodejs/integration-steps/#verify-payment-signature
 */
export function verifyPaymentSignature(
  orderId: string,
  paymentId: string,
  signature: string,
  keySecret: string,
): boolean {
  const expected = createHmac('sha256', keySecret).update(`${orderId}|${paymentId}`).digest('hex');
  const a = Buffer.from(expected);
  const b = Buffer.from(signature);
  // timingSafeEqual throws on different lengths, and the comparison must not leak timing.
  return a.length === b.length && timingSafeEqual(a, b);
}

/** Safely parses a JSON object request body, returning null on invalid input. */
export async function readJsonObject(req: Request): Promise<Record<string, unknown> | null> {
  try {
    const body: unknown = await req.json();
    return body !== null && typeof body === 'object' && !Array.isArray(body)
      ? (body as Record<string, unknown>)
      : null;
  } catch {
    return null;
  }
}

export const isNonEmptyString = (value: unknown): value is string =>
  typeof value === 'string' && value.length > 0;
