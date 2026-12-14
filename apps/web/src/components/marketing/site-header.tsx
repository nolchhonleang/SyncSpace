'use client';

import Link from 'next/link';
import { Moon, Sun } from 'lucide-react';
import { useUiStore } from '@/stores/ui-store';

export function SiteHeader() {
  const theme = useUiStore((s) => s.theme);
  const toggleTheme = useUiStore((s) => s.toggleTheme);

  return (
    <header className="glass-panel-strong sticky top-0 z-40 rounded-none border-x-0 border-t-0">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-6">
        <Link href="/" className="font-display text-xl font-bold tracking-tight text-brand-700">
          SyncSpace
        </Link>
        <nav className="hidden items-center gap-6 text-sm font-medium text-ink-muted md:flex">
          <Link href="/features" className="hover:text-ink">
            Features
          </Link>
          <Link href="/pricing" className="hover:text-ink">
            Pricing
          </Link>
        </nav>
        <div className="flex items-center gap-2">
          <button
            type="button"
            aria-label="Toggle theme"
            className="btn-ghost h-9 w-9 rounded-md p-0"
            onClick={toggleTheme}
          >
            {theme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
          </button>
          <Link href="/login" className="btn-ghost hidden sm:inline-flex">
            Sign in
          </Link>
          <Link href="/register" className="btn-primary">
            Get started
          </Link>
        </div>
      </div>
    </header>
  );
}
