import { serve } from '@hono/node-server';
import Razorpay from 'razorpay';
import { createApp } from './app.ts';

const keyId = process.env.RAZORPAY_KEY_ID;
const keySecret = process.env.RAZORPAY_KEY_SECRET;

if (!keyId || !keySecret) {
  console.error(
    'Set RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET in examples/server/.env (copy .env.example).',
  );
  process.exit(1);
}
if (!keyId.startsWith('rzp_test_')) {
  console.warn('RAZORPAY_KEY_ID is not a test key. The examples are meant for test mode.');
}

const razorpay = new Razorpay({ key_id: keyId, key_secret: keySecret });
const allowedOrigins = process.env.CORS_ORIGINS?.split(',')
  .map((origin) => origin.trim())
  .filter(Boolean);

const app = createApp({
  keyId,
  keySecret,
  orders: razorpay.orders,
  ...(allowedOrigins?.length && { allowedOrigins }),
});

const port = Number(process.env.PORT ?? 8787);
serve({ fetch: app.fetch, port }, (info) => {
  console.log(`Example server listening on http://localhost:${info.port}`);
});
