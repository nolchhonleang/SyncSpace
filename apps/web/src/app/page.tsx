import Link from 'next/link';
import { SiteHeader } from '@/components/marketing/site-header';
import { SiteFooter } from '@/components/marketing/site-footer';

const features = [
  {
    title: 'Kanban that stays honest',
    body: 'Drag tasks across status lanes with optimistic updates, permission checks, and offline queueing that reconciles when you reconnect.',
  },
  {
    title: 'Documents that sync live',
    body: 'TipTap + Yjs collaborative editing with presence cursors so teammates write the same page without overwriting each other.',
  },
  {
    title: 'Messages next to the work',
    body: 'Workspace channels, typing indicators, and socket delivery keep decisions beside projects instead of buried in another app.',
  },
];

const steps = [
  { title: 'Create a workspace', body: 'Spin up an organization and invite the people who ship with you.' },
  { title: 'Plan the work', body: 'Projects, boards, and calendars share one permission model.' },
  { title: 'Collaborate in realtime', body: 'Chat, edit docs, and watch updates land without refreshing.' },
];

export default function LandingPage() {
  return (
    <div className="min-h-screen">
      <SiteHeader />
      <main>
        <section className="relative overflow-hidden">
          <div
            className="absolute inset-0 -z-10 bg-[radial-gradient(circle_at_20%_20%,rgb(15_118_110/0.16),transparent_45%),radial-gradient(circle_at_80%_0%,rgb(14_165_233/0.12),transparent_40%),linear-gradient(180deg,#f8fafc_0%,#eef6f5_55%,#f8fafc_100%)] dark:bg-[radial-gradient(circle_at_20%_20%,rgb(45_212_191/0.12),transparent_45%),radial-gradient(circle_at_80%_0%,rgb(56_189_248/0.08),transparent_40%),linear-gradient(180deg,#0b1220_0%,#0f1a24_100%)]"
            aria-hidden
          />
          <div className="mx-auto grid max-w-6xl gap-10 px-4 pb-20 pt-16 sm:px-6 lg:grid-cols-[1.05fr_0.95fr] lg:items-center lg:pt-24">
            <div className="animate-fade-up">
              <p className="font-display text-4xl font-bold tracking-tight text-brand-700 sm:text-5xl lg:text-6xl">
                SyncSpace
              </p>
              <h1 className="mt-4 max-w-xl text-2xl font-semibold tracking-tight text-ink sm:text-3xl">
                One workspace for projects, chat, and live documents.
              </h1>
              <p className="mt-4 max-w-lg text-base text-ink-muted sm:text-lg">
                Built for teams that need realtime collaboration without losing ownership, permissions,
                or offline work when the network drops.
              </p>
              <div className="mt-8 flex flex-wrap gap-3">
                <Link href="/register" className="btn-primary px-5 py-2.5">
                  Start free
                </Link>
                <Link href="/login" className="btn-secondary px-5 py-2.5">
                  Sign in
                </Link>
              </div>
              <p className="mt-4 text-xs text-ink-subtle">
                Open-source demo accounts are listed in the project README after seeding.
              </p>
            </div>

            <div className="animate-fade-up relative min-h-[300px] overflow-hidden rounded-xl border border-line shadow-lift [animation-delay:120ms]">
              <div className="absolute inset-0 bg-[linear-gradient(145deg,#0f766e_0%,#0e7490_48%,#155e75_100%)]" />
              <div className="absolute inset-5 rounded-lg border border-white/20 bg-slate-950/25 p-4 backdrop-blur-sm">
                <div className="mb-4 flex items-center justify-between">
                  <div className="flex gap-2">
                    <span className="h-2.5 w-2.5 rounded-full bg-white/70" />
                    <span className="h-2.5 w-2.5 rounded-full bg-white/50" />
                    <span className="h-2.5 w-2.5 rounded-full bg-white/40" />
                  </div>
                  <span className="rounded-full bg-emerald-400/20 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-emerald-100">
                    Live
                  </span>
                </div>
                <div className="grid gap-3 sm:grid-cols-3">
                  {[
                    { title: 'Backlog', cards: ['Define RBAC matrix', 'Seed demo data'] },
                    { title: 'In progress', cards: ['Realtime messaging'] },
                    { title: 'Done', cards: ['Auth + refresh tokens'] },
                  ].map((col) => (
                    <div key={col.title} className="rounded-md bg-white/10 p-3">
                      <p className="text-[11px] font-semibold uppercase tracking-wide text-white/75">
                        {col.title}
                      </p>
                      <div className="mt-3 space-y-2">
                        {col.cards.map((card) => (
                          <div
                            key={card}
                            className="rounded bg-white/20 px-2 py-2 text-[11px] font-medium text-white"
                          >
                            {card}
                          </div>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
                <div className="mt-4 rounded-md bg-white/10 px-3 py-2 text-[11px] text-white/85">
                  Alice is editing · Team Handbook · changes syncing
                </div>
              </div>
            </div>
          </div>
        </section>

        <section className="border-t border-line bg-surface-raised py-16">
          <div className="mx-auto max-w-6xl px-4 sm:px-6">
            <h2 className="font-display text-2xl font-semibold text-ink">Built for realtime teams</h2>
            <p className="mt-2 max-w-2xl text-ink-muted">
              SyncSpace keeps projects, conversations, and documents in one permission-aware flow —
              with presence, offline sync, and collaborative editing that feels native.
            </p>
            <div className="mt-10 grid gap-8 md:grid-cols-3">
              {features.map((item, i) => (
                <div
                  key={item.title}
                  className="animate-fade-up"
                  style={{ animationDelay: `${i * 80}ms` }}
                >
                  <h3 className="text-lg font-semibold text-ink">{item.title}</h3>
                  <p className="mt-2 text-sm leading-relaxed text-ink-muted">{item.body}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        <section className="border-t border-line py-16">
          <div className="mx-auto max-w-6xl px-4 sm:px-6">
            <h2 className="font-display text-2xl font-semibold text-ink">From signup to shipping</h2>
            <p className="mt-2 max-w-2xl text-ink-muted">
              A short path from empty workspace to collaborative delivery — without fake dashboards.
            </p>
            <ol className="mt-10 grid gap-6 md:grid-cols-3">
              {steps.map((step, index) => (
                <li key={step.title} className="card-panel p-5 transition hover:-translate-y-0.5 hover:shadow-lift">
                  <p className="text-xs font-semibold uppercase tracking-wide text-brand-700">
                    Step {index + 1}
                  </p>
                  <h3 className="mt-2 text-base font-semibold text-ink">{step.title}</h3>
                  <p className="mt-2 text-sm text-ink-muted">{step.body}</p>
                </li>
              ))}
            </ol>
            <div className="mt-10">
              <Link href="/register" className="btn-primary px-5 py-2.5">
                Create your workspace
              </Link>
            </div>
          </div>
        </section>
      </main>
      <SiteFooter />
    </div>
  );
}
