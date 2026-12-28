import { PayButton } from '@/components/PayButton';

export default function HomePage() {
  return (
    <main className="card">
      <h1>razorpay-js</h1>
      <p className="muted">Next.js App Router example · test mode</p>
      <PayButton />
    </main>
  );
}
