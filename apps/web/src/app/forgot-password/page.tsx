'use client';

import { useState } from 'react';
import { SiteHeader } from '@/components/marketing/site-header';
import { authApi } from '@/lib/api/endpoints';

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState('');
  const [message, setMessage] = useState<string | null>(null);
  const [token, setToken] = useState<string | null>(null);

  return (
    <div className="min-h-screen bg-surface">
      <SiteHeader />
      <main className="mx-auto max-w-md px-6 py-16">
        <h1 className="font-display text-3xl font-semibold">Reset password</h1>
        <form
          className="mt-8 space-y-4 rounded-xl border border-line bg-surface-raised p-6 shadow-soft"
          onSubmit={async (e) => {
            e.preventDefault();
            const res = (await authApi.forgotPassword(email)) as {
              message: string;
              resetToken?: string;
            };
            setMessage(res.message);
            setToken(res.resetToken ?? null);
          }}
        >
          <input
            className="input"
            type="email"
            required
            placeholder="Email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
          />
          <button type="submit" className="btn-primary w-full">
            Send reset link
          </button>
          {message ? <p className="text-sm text-ink-muted">{message}</p> : null}
          {token ? (
            <p className="break-all text-xs text-ink-subtle">
              Dev token: <a className="text-brand-700 underline" href={`/reset-password?token=${token}`}>{token}</a>
            </p>
          ) : null}
        </form>
      </main>
    </div>
  );
}
