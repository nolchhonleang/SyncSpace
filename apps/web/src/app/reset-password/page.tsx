'use client';

import { useSearchParams, useRouter } from 'next/navigation';
import { Suspense, useState } from 'react';
import { SiteHeader } from '@/components/marketing/site-header';
import { authApi } from '@/lib/api/endpoints';

function ResetForm() {
  const params = useSearchParams();
  const router = useRouter();
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const token = params.get('token') ?? '';

  return (
    <form
      className="mt-8 space-y-4 rounded-xl border border-line bg-surface-raised p-6 shadow-soft"
      onSubmit={async (e) => {
        e.preventDefault();
        setError(null);
        try {
          await authApi.resetPassword({ token, password });
          router.push('/login');
        } catch (err) {
          setError(err instanceof Error ? err.message : 'Reset failed');
        }
      }}
    >
      <input
        className="input"
        type="password"
        required
        minLength={8}
        placeholder="New password"
        value={password}
        onChange={(e) => setPassword(e.target.value)}
      />
      {error ? <p className="text-sm text-danger">{error}</p> : null}
      <button type="submit" className="btn-primary w-full">
        Update password
      </button>
    </form>
  );
}

export default function ResetPasswordPage() {
  return (
    <div className="min-h-screen bg-surface">
      <SiteHeader />
      <main className="mx-auto max-w-md px-6 py-16">
        <h1 className="font-display text-3xl font-semibold">Choose a new password</h1>
        <Suspense>
          <ResetForm />
        </Suspense>
      </main>
    </div>
  );
}
