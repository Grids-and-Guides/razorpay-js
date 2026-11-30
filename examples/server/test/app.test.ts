import { createHmac } from 'node:crypto';
import { describe, expect, it, vi } from 'vitest';
import { createApp, verifyPaymentSignature, type OrdersApi } from '../src/app.ts';

const keyId = 'rzp_test_example';
const keySecret = 'test_secret';

function setup(create: OrdersApi['create'] = async (p) => ({ id: 'order_123', ...p })) {
  const orders = { create: vi.fn(create) };
  const app = createApp({ keyId, keySecret, orders });
  const post = (path: string, body: unknown, headers: Record<string, string> = {}) =>
    app.request(path, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...headers },
      body: typeof body === 'string' ? body : JSON.stringify(body),
    });
  return { app, orders, post };
}

const sign = (orderId: string, paymentId: string, secret = keySecret) =>
  createHmac('sha256', secret).update(`${orderId}|${paymentId}`).digest('hex');

describe('POST /orders', () => {
  it('creates an order and returns it with the public key ID', async () => {
    const { orders, post } = setup();
    const res = await post('/orders', { amount: 50000, receipt: 'r1', notes: { plan: 'pro' } });

    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ id: 'order_123', amount: 50000, currency: 'INR', keyId });
    expect(orders.create).toHaveBeenCalledWith({
      amount: 50000,
      currency: 'INR',
      receipt: 'r1',
      notes: { plan: 'pro' },
    });
  });

  it('passes a custom currency through', async () => {
    const { orders, post } = setup();
    await post('/orders', { amount: 1000, currency: 'USD' });
    expect(orders.create).toHaveBeenCalledWith({ amount: 1000, currency: 'USD' });
  });

  it.each([
    ['a missing amount', {}],
    ['a string amount', { amount: '500' }],
    ['a fractional amount', { amount: 100.5 }],
    ['an amount below the minimum', { amount: 99 }],
    ['a lowercase currency', { amount: 100, currency: 'inr' }],
    ['a non-string receipt', { amount: 100, receipt: 1 }],
    ['array notes', { amount: 100, notes: [] }],
    ['a non-object body', [1]],
    ['invalid JSON', '{'],
  ])('rejects %s with 400', async (_, body) => {
    const { orders, post } = setup();
    const res = await post('/orders', body);
    expect(res.status).toBe(400);
    expect(await res.json()).toHaveProperty('error');
    expect(orders.create).not.toHaveBeenCalled();
  });

  it('returns 502 with the Razorpay error description when the API fails', async () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => {});
    const { post } = setup(async () => {
      throw { statusCode: 401, error: { description: 'Authentication failed' } };
    });
    const res = await post('/orders', { amount: 100 });
    expect(res.status).toBe(502);
    expect(await res.json()).toEqual({ error: 'Authentication failed' });
    expect(error).toHaveBeenCalled();
    error.mockRestore();
  });

  it('returns a generic message for unexpected errors', async () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => {});
    const { post } = setup(async () => {
      throw new Error('network down');
    });
    const res = await post('/orders', { amount: 100 });
    expect(await res.json()).toEqual({ error: 'Could not create the order.' });
    error.mockRestore();
  });
});

describe('POST /verify', () => {
  const ids = { razorpay_order_id: 'order_123', razorpay_payment_id: 'pay_456' };

  it('accepts a valid signature', async () => {
    const { post } = setup();
    const res = await post('/verify', { ...ids, razorpay_signature: sign('order_123', 'pay_456') });
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({
      verified: true,
      orderId: 'order_123',
      paymentId: 'pay_456',
    });
  });

  it.each([
    ['signed with another secret', sign('order_123', 'pay_456', 'other')],
    ['for another payment', sign('order_123', 'pay_789')],
    ['of the wrong length', 'abc'],
  ])('rejects a signature %s', async (_, razorpay_signature) => {
    const { post } = setup();
    const res = await post('/verify', { ...ids, razorpay_signature });
    expect(res.status).toBe(400);
    expect(await res.json()).toMatchObject({ verified: false });
  });

  it('rejects missing fields', async () => {
    const { post } = setup();
    const res = await post('/verify', { razorpay_order_id: 'order_123' });
    expect(res.status).toBe(400);
    expect(await res.json()).toMatchObject({ verified: false });
  });
});

describe('verifyPaymentSignature', () => {
  it('matches the HMAC documented by Razorpay', () => {
    expect(verifyPaymentSignature('o', 'p', sign('o', 'p'), keySecret)).toBe(true);
    expect(verifyPaymentSignature('o', 'p', sign('o', 'p').toUpperCase(), keySecret)).toBe(false);
  });
});

describe('CORS', () => {
  it('allows localhost origins by default', async () => {
    const { post } = setup();
    const res = await post('/orders', { amount: 100 }, { Origin: 'http://localhost:5173' });
    expect(res.headers.get('access-control-allow-origin')).toBe('http://localhost:5173');
  });

  it('does not allow other origins by default', async () => {
    const { post } = setup();
    const res = await post('/orders', { amount: 100 }, { Origin: 'https://evil.example' });
    expect(res.headers.get('access-control-allow-origin')).toBeNull();
  });

  it('uses allowedOrigins when given', async () => {
    const app = createApp({
      keyId,
      keySecret,
      orders: { create: vi.fn() },
      allowedOrigins: ['https://shop.example'],
    });
    const allowed = await app.request('/', { headers: { Origin: 'https://shop.example' } });
    const local = await app.request('/', { headers: { Origin: 'http://localhost:5173' } });
    expect(allowed.headers.get('access-control-allow-origin')).toBe('https://shop.example');
    expect(local.headers.get('access-control-allow-origin')).toBeNull();
  });
});

describe('GET /', () => {
  it('reports health', async () => {
    const { app } = setup();
    expect(await (await app.request('/')).json()).toEqual({ ok: true });
  });
});
