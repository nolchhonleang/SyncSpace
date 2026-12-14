'use client';

import { Suspense, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import Link from 'next/link';
import { SiteHeader } from '@/components/marketing/site-header';
import { authApi } from '@/lib/api/endpoints';

function VerifyForm() {
  const params = useSearchParams();
  const [token, setToken] = useState(params.get('token') ?? '');
  const [message, setMessage] = useState(
    params.get('registered') ? 'Check your email (or use the dev token from the API response).' : null,
  );

  return (
    <form
      className="mt-8 space-y-4 rounded-xl border border-line bg-surface-raised p-6 shadow-soft"
      onSubmit={async (e) => {
        e.preventDefault();
        const res = (await authApi.verifyEmail(token)) as { message: string };
        setMessage(res.message);
      }}
    >
      <input
        className="input"
        placeholder="Verification token"
        value={token}
        onChange={(e) => setToken(e.target.value)}
      />
      <button type="submit" className="btn-primary w-full">
        Verify email
      </button>
      {message ? <p className="text-sm text-ink-muted">{message}</p> : null}
      <Link href="/login" className="block text-center text-sm text-brand-700 hover:underline">
        Continue to sign in
      </Link>
    </form>
  );
}

export default function VerifyEmailPage() {
  return (
    <div className="min-h-screen bg-surface">
      <SiteHeader />
      <main className="mx-auto max-w-md px-6 py-16">
        <h1 className="font-display text-3xl font-semibold">Verify your email</h1>
        <Suspense>
          <VerifyForm />
        </Suspense>
      </main>
    </div>
  );
}
