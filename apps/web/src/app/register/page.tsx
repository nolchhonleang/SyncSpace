'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { zodResolver } from '@hookform/resolvers/zod';
import { registerSchema } from '@syncspace/validation';
import { useAuthStore } from '@/stores/auth-store';
import { SiteHeader } from '@/components/marketing/site-header';
import { ApiError } from '@/lib/api/client';
import { useState } from 'react';

type FormValues = z.infer<typeof registerSchema>;

export default function RegisterPage() {
  const router = useRouter();
  const registerUser = useAuthStore((s) => s.register);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<FormValues>({ resolver: zodResolver(registerSchema) });

  const onSubmit = handleSubmit(async (values) => {
    setError(null);
    try {
      await registerUser(values.email, values.password, values.displayName);
      setDone(true);
      setTimeout(() => router.push('/verify-email'), 800);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Registration failed');
    }
  });

  return (
    <div className="min-h-screen">
      <SiteHeader />
      <main className="mx-auto flex max-w-md flex-col px-4 py-16">
        <h1 className="font-display text-3xl font-bold text-ink">Create your account</h1>
        <p className="mt-2 text-sm text-ink-muted">Join SyncSpace and invite your team.</p>
        {done ? (
          <p className="mt-8 rounded-md bg-success-soft p-4 text-sm text-success">
            Account created. Check your email to verify, or continue to verification.
          </p>
        ) : (
          <form onSubmit={onSubmit} className="mt-8 space-y-4">
            <div>
              <label className="label" htmlFor="displayName">
                Display name
              </label>
              <input id="displayName" className="input" {...register('displayName')} />
              {errors.displayName ? (
                <p className="mt-1 text-xs text-danger">{errors.displayName.message}</p>
              ) : null}
            </div>
            <div>
              <label className="label" htmlFor="email">
                Email
              </label>
              <input id="email" type="email" className="input" {...register('email')} />
              {errors.email ? (
                <p className="mt-1 text-xs text-danger">{errors.email.message}</p>
              ) : null}
            </div>
            <div>
              <label className="label" htmlFor="password">
                Password
              </label>
              <input id="password" type="password" className="input" {...register('password')} />
              {errors.password ? (
                <p className="mt-1 text-xs text-danger">{errors.password.message}</p>
              ) : null}
            </div>
            {error ? <p className="text-sm text-danger">{error}</p> : null}
            <button type="submit" className="btn-primary w-full" disabled={isSubmitting}>
              {isSubmitting ? 'Creating…' : 'Create account'}
            </button>
          </form>
        )}
        <p className="mt-6 text-sm text-ink-muted">
          Already have an account?{' '}
          <Link href="/login" className="font-medium text-brand-700 hover:underline">
            Sign in
          </Link>
        </p>
      </main>
    </div>
  );
}
