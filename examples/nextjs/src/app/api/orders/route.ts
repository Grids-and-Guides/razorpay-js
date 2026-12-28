import { NextResponse } from 'next/server';
import { MIN_AMOUNT, createRazorpayClient, getRazorpayEnv, readJsonObject } from '@/lib/razorpay';

/** Razorpay API errors look like `{ statusCode, error: { description } }`. */
function describeRazorpayError(err: unknown): string {
  const description = (err as { error?: { description?: unknown } } | null)?.error?.description;
  return typeof description === 'string' ? description : 'Could not create the order.';
}

/**
 * Creates a Razorpay order. Body: `{ amount, currency?, receipt?, notes? }`, with `amount` in the
 * currency's smallest unit (paise for INR).
 *
 * A real store must calculate the amount on the server (from a cart or product ID). This example
 * accepts it from the client only to keep the demo simple.
 */
export async function POST(req: Request): Promise<NextResponse> {
  const env = getRazorpayEnv();
  if (!env) {
    return NextResponse.json(
      { error: 'Set RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET in .env.local.' },
      { status: 500 },
    );
  }

  const body = await readJsonObject(req);
  if (!body) {
    return NextResponse.json({ error: 'Send a JSON object body.' }, { status: 400 });
  }

  const { amount, currency = 'INR', receipt, notes } = body;
  if (typeof amount !== 'number' || !Number.isInteger(amount) || amount < MIN_AMOUNT) {
    return NextResponse.json(
      { error: `amount must be an integer of at least ${MIN_AMOUNT} (in paise for INR).` },
      { status: 400 },
    );
  }
  if (typeof currency !== 'string' || !/^[A-Z]{3}$/.test(currency)) {
    return NextResponse.json(
      { error: 'currency must be a 3-letter ISO code, such as INR.' },
      { status: 400 },
    );
  }
  if (receipt !== undefined && typeof receipt !== 'string') {
    return NextResponse.json({ error: 'receipt must be a string.' }, { status: 400 });
  }
  if (
    notes !== undefined &&
    (notes === null || typeof notes !== 'object' || Array.isArray(notes))
  ) {
    return NextResponse.json({ error: 'notes must be an object.' }, { status: 400 });
  }

  try {
    const razorpay = createRazorpayClient(env);
    const order = await razorpay.orders.create({
      amount,
      currency,
      ...(receipt !== undefined && { receipt }),
      ...(notes !== undefined && { notes: notes as Record<string, string | number> }),
    });
    // keyId is public: Checkout needs it, so the client doesn't need a NEXT_PUBLIC_* variable.
    return NextResponse.json({
      id: order.id,
      amount: Number(order.amount),
      currency: order.currency,
      keyId: env.keyId,
    });
  } catch (err) {
    console.error('Razorpay order creation failed:', err);
    return NextResponse.json({ error: describeRazorpayError(err) }, { status: 502 });
  }
}
