import Link from 'next/link';
import { SiteHeader } from '@/components/marketing/site-header';
import { SiteFooter } from '@/components/marketing/site-footer';

const features = [
  ['Identity & workspaces', 'Secure auth, RBAC roles, invitations, and tenant isolation.'],
  ['Realtime engine', 'Presence, messaging, typing indicators, and live task updates.'],
  ['Collaborative docs', 'TipTap + Yjs CRDT editing with reconnect recovery.'],
  ['Projects & Kanban', 'Tasks, priorities, board drag-and-drop, calendar views.'],
  ['Workflows', 'Trigger/condition/action automation with execution history.'],
  ['Offline sync', 'IndexedDB queue, retry after reconnect, conflict visibility.'],
];

export default function FeaturesPage() {
  return (
    <div className="min-h-screen bg-surface">
      <SiteHeader />
      <main className="mx-auto max-w-6xl px-6 py-16">
        <h1 className="font-display text-4xl font-semibold">Product features</h1>
        <p className="mt-3 max-w-2xl text-ink-muted">
          SyncSpace combines project management, messaging, and collaborative documents in one
          permission-aware workspace.
        </p>
        <div className="mt-10 grid gap-4 md:grid-cols-2">
          {features.map(([title, body]) => (
            <article key={title} className="rounded-xl border border-line bg-surface-raised p-5 shadow-soft">
              <h2 className="font-semibold">{title}</h2>
              <p className="mt-2 text-sm text-ink-muted">{body}</p>
            </article>
          ))}
        </div>
        <Link href="/register" className="btn-primary mt-10 inline-flex">
          Get started
        </Link>
      </main>
      <SiteFooter />
    </div>
  );
}
