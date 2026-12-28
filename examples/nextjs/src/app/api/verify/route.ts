import { NextResponse } from 'next/server';
import {
  getRazorpayEnv,
  isNonEmptyString,
  readJsonObject,
  verifyPaymentSignature,
} from '@/lib/razorpay';

/**
 * Verifies a payment. Body: the `razorpay_order_id`, `razorpay_payment_id` and
 * `razorpay_signature` that Checkout passes to the success handler.
 */
export async function POST(req: Request): Promise<NextResponse> {
  const env = getRazorpayEnv();
  if (!env) {
    return NextResponse.json(
      { error: 'Set RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET in .env.local.', verified: false },
      { status: 500 },
    );
  }

  const body = await readJsonObject(req);
  const orderId = body?.razorpay_order_id;
  const paymentId = body?.razorpay_payment_id;
  const signature = body?.razorpay_signature;

  if (!isNonEmptyString(orderId) || !isNonEmptyString(paymentId) || !isNonEmptyString(signature)) {
    return NextResponse.json(
      {
        error: 'Send razorpay_order_id, razorpay_payment_id and razorpay_signature.',
        verified: false,
      },
      { status: 400 },
    );
  }

  if (!verifyPaymentSignature(orderId, paymentId, signature, env.keySecret)) {
    return NextResponse.json(
      { error: 'Signature does not match.', verified: false },
      { status: 400 },
    );
  }

  // A real store would now mark the order as paid in its database.
  return NextResponse.json({ verified: true, orderId, paymentId });
}
