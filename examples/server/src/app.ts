import { createHmac, timingSafeEqual } from 'node:crypto';
import { Hono } from 'hono';
import { cors } from 'hono/cors';

/** The part of the Razorpay Node SDK this server uses. Tests pass a fake. */
export interface OrdersApi {
  create(params: {
    amount: number;
    currency: string;
    receipt?: string;
    notes?: Record<string, string | number>;
  }): Promise<{ id: string; amount: number | string; currency: string }>;
}

export interface AppOptions {
  keyId: string;
  keySecret: string;
  orders: OrdersApi;
  /** Origins allowed to call the API. Defaults to any http://localhost or http://127.0.0.1 port. */
  allowedOrigins?: string[];
}

/** Razorpay's minimum order amount is ₹1 (100 paise). */
export const MIN_AMOUNT = 100;

const LOCALHOST = /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/;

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

const isNonEmptyString = (value: unknown): value is string =>
  typeof value === 'string' && value.length > 0;

async function readJson(req: Request): Promise<Record<string, unknown> | null> {
  try {
    const body: unknown = await req.json();
    return body !== null && typeof body === 'object' && !Array.isArray(body)
      ? (body as Record<string, unknown>)
      : null;
  } catch {
    return null;
  }
}

/** Razorpay API errors look like `{ statusCode, error: { description } }`. */
function describeRazorpayError(err: unknown): string {
  const description = (err as { error?: { description?: unknown } } | null)?.error?.description;
  return typeof description === 'string' ? description : 'Could not create the order.';
}

export function createApp({ keyId, keySecret, orders, allowedOrigins }: AppOptions): Hono {
  const app = new Hono();

  app.use(
    '*',
    cors({
      origin: (origin) =>
        (allowedOrigins ? allowedOrigins.includes(origin) : LOCALHOST.test(origin)) ? origin : null,
    }),
  );

  app.get('/', (c) => c.json({ ok: true }));

  /**
   * Creates an order. Body: `{ amount, currency?, receipt?, notes? }`, with `amount` in the
   * currency's smallest unit (paise for INR).
   *
   * A real store must work out the amount on the server (from a cart or product ID). This example
   * accepts it from the client only so every example app can try any amount.
   */
  app.post('/orders', async (c) => {
    const body = await readJson(c.req.raw);
    if (!body) return c.json({ error: 'Send a JSON object body.' }, 400);

    const { amount, currency = 'INR', receipt, notes } = body;
    if (typeof amount !== 'number' || !Number.isInteger(amount) || amount < MIN_AMOUNT) {
      return c.json(
        { error: `amount must be an integer of at least ${MIN_AMOUNT} (in paise for INR).` },
        400,
      );
    }
    if (typeof currency !== 'string' || !/^[A-Z]{3}$/.test(currency)) {
      return c.json({ error: 'currency must be a 3-letter ISO code, such as INR.' }, 400);
    }
    if (receipt !== undefined && typeof receipt !== 'string') {
      return c.json({ error: 'receipt must be a string.' }, 400);
    }
    if (
      notes !== undefined &&
      (notes === null || typeof notes !== 'object' || Array.isArray(notes))
    ) {
      return c.json({ error: 'notes must be an object.' }, 400);
    }

    try {
      const order = await orders.create({
        amount,
        currency,
        ...(receipt !== undefined && { receipt }),
        ...(notes !== undefined && { notes: notes as Record<string, string | number> }),
      });
      // keyId is public: Checkout needs it, so the client doesn't have to configure it separately.
      return c.json({
        id: order.id,
        amount: Number(order.amount),
        currency: order.currency,
        keyId,
      });
    } catch (err) {
      console.error('Razorpay order creation failed:', err);
      return c.json({ error: describeRazorpayError(err) }, 502);
    }
  });

  /**
   * Verifies a payment. Body: the `razorpay_order_id`, `razorpay_payment_id` and
   * `razorpay_signature` that Checkout passes to the success handler.
   */
  app.post('/verify', async (c) => {
    const body = await readJson(c.req.raw);
    const orderId = body?.razorpay_order_id;
    const paymentId = body?.razorpay_payment_id;
    const signature = body?.razorpay_signature;
    if (
      !isNonEmptyString(orderId) ||
      !isNonEmptyString(paymentId) ||
      !isNonEmptyString(signature)
    ) {
      return c.json(
        {
          error: 'Send razorpay_order_id, razorpay_payment_id and razorpay_signature.',
          verified: false,
        },
        400,
      );
    }

    if (!verifyPaymentSignature(orderId, paymentId, signature, keySecret)) {
      return c.json({ error: 'Signature does not match.', verified: false }, 400);
    }
    // A real store would now mark the order as paid in its database.
    return c.json({ verified: true, orderId, paymentId });
  });

  return app;
}
