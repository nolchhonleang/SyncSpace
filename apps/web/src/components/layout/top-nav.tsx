'use client';

import Link from 'next/link';
import { Menu, Moon, Sun, LogOut } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useUiStore } from '@/stores/ui-store';
import { useAuthStore } from '@/stores/auth-store';
import { NotificationsBell } from './notifications-bell';
import { ConnectionStatus } from './connection-status';
import { initials } from '@/lib/utils';

export function TopNav({ title }: { title?: string }) {
  const setSidebarOpen = useUiStore((s) => s.setSidebarOpen);
  const theme = useUiStore((s) => s.theme);
  const toggleTheme = useUiStore((s) => s.toggleTheme);
  const user = useAuthStore((s) => s.user);
  const logout = useAuthStore((s) => s.logout);
  const router = useRouter();

  return (
    <header className="glass-panel-strong sticky top-0 z-30 flex h-topbar items-center justify-between gap-3 rounded-none border-x-0 border-t-0 px-4">
      <div className="flex items-center gap-3">
        <button
          type="button"
          className="btn-ghost h-9 w-9 p-0 lg:hidden"
          onClick={() => setSidebarOpen(true)}
          aria-label="Open menu"
        >
          <Menu className="h-4 w-4" />
        </button>
        {title ? <h1 className="text-sm font-semibold text-ink sm:text-base">{title}</h1> : null}
        <ConnectionStatus />
      </div>
      <div className="flex items-center gap-1.5">
        <NotificationsBell />
        <button
          type="button"
          aria-label="Toggle theme"
          className="btn-ghost h-9 w-9 p-0"
          onClick={toggleTheme}
        >
          {theme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
        </button>
        <Link
          href="/app/settings/profile"
          className="ml-1 flex h-9 w-9 items-center justify-center rounded-full bg-brand-100 text-xs font-bold text-brand-800"
          title={user?.displayName}
        >
          {user ? initials(user.displayName) : '?'}
        </Link>
        <button
          type="button"
          className="btn-ghost h-9 w-9 p-0"
          aria-label="Sign out"
          onClick={async () => {
            await logout();
            router.replace('/login');
          }}
        >
          <LogOut className="h-4 w-4" />
        </button>
      </div>
    </header>
  );
}
