import Link from 'next/link';
import { SiteHeader } from '@/components/marketing/site-header';
import { SiteFooter } from '@/components/marketing/site-footer';

const plans = [
  {
    name: 'Starter',
    price: 'Free',
    detail: 'For small teams evaluating SyncSpace locally or self-hosted.',
    items: ['1 organization', '2 workspaces', 'Realtime messaging', 'Collaborative docs'],
  },
  {
    name: 'Team',
    price: '$12',
    detail: 'Per user / month for growing product and operations teams.',
    items: ['Unlimited workspaces', 'Workflow automation', 'File management', 'Audit history'],
  },
  {
    name: 'Business',
    price: '$28',
    detail: 'Per user / month with advanced administration and support.',
    items: ['SSO-ready architecture', 'Advanced analytics', 'Priority support', 'Custom retention'],
  },
];

export default function PricingPage() {
  return (
    <div className="min-h-screen bg-surface">
      <SiteHeader />
      <main className="mx-auto max-w-6xl px-6 py-16">
        <h1 className="font-display text-4xl font-semibold">Pricing</h1>
        <p className="mt-3 max-w-2xl text-ink-muted">
          Transparent plans for collaborative teams. Self-host with Docker or deploy to your cloud.
        </p>
        <div className="mt-10 grid gap-5 lg:grid-cols-3">
          {plans.map((plan) => (
            <article key={plan.name} className="flex flex-col rounded-xl border border-line bg-surface-raised p-6 shadow-soft">
              <h2 className="text-lg font-semibold">{plan.name}</h2>
              <p className="mt-2 font-display text-3xl font-semibold text-brand-700">{plan.price}</p>
              <p className="mt-2 text-sm text-ink-muted">{plan.detail}</p>
              <ul className="mt-6 flex-1 space-y-2 text-sm text-ink-muted">
                {plan.items.map((item) => (
                  <li key={item}>• {item}</li>
                ))}
              </ul>
              <Link href="/register" className="btn-primary mt-6 justify-center">
                Choose {plan.name}
              </Link>
            </article>
          ))}
        </div>
      </main>
      <SiteFooter />
    </div>
  );
}
