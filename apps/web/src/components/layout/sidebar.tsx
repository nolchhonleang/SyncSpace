'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  Activity,
  BarChart3,
  CalendarDays,
  FileText,
  FolderKanban,
  Home,
  MessageSquare,
  Search,
  Settings,
  Users,
  Workflow,
  Bell,
  Files,
  X,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { useUiStore } from '@/stores/ui-store';
import { WorkspaceSwitcher } from './workspace-switcher';

type NavItem = {
  href: string;
  label: string;
  icon: typeof Home;
  exact?: boolean;
};

const groups = (workspaceId: string): { label: string; items: NavItem[] }[] => [
  {
    label: 'Work',
    items: [
      { href: `/app/w/${workspaceId}`, label: 'Overview', icon: Home, exact: true },
      { href: `/app/w/${workspaceId}/projects`, label: 'Projects', icon: FolderKanban },
      { href: `/app/w/${workspaceId}/calendar`, label: 'Calendar', icon: CalendarDays },
    ],
  },
  {
    label: 'Collaborate',
    items: [
      { href: `/app/w/${workspaceId}/messages`, label: 'Messages', icon: MessageSquare },
      { href: `/app/w/${workspaceId}/documents`, label: 'Documents', icon: FileText },
      { href: `/app/w/${workspaceId}/files`, label: 'Files', icon: Files },
    ],
  },
  {
    label: 'Insights',
    items: [
      { href: `/app/w/${workspaceId}/activity`, label: 'Activity', icon: Activity },
      { href: `/app/w/${workspaceId}/analytics`, label: 'Analytics', icon: BarChart3 },
      { href: `/app/w/${workspaceId}/search`, label: 'Search', icon: Search },
      { href: `/app/w/${workspaceId}/notifications`, label: 'Notifications', icon: Bell },
    ],
  },
  {
    label: 'Manage',
    items: [
      { href: `/app/w/${workspaceId}/members`, label: 'Members', icon: Users },
      { href: `/app/w/${workspaceId}/workflows`, label: 'Workflows', icon: Workflow },
      { href: `/app/w/${workspaceId}/settings`, label: 'Settings', icon: Settings },
    ],
  },
];

export function Sidebar({ workspaceId }: { workspaceId: string }) {
  const pathname = usePathname();
  const open = useUiStore((s) => s.sidebarOpen);
  const setOpen = useUiStore((s) => s.setSidebarOpen);

  const nav = (
    <div className="flex h-full flex-col">
      <div className="flex items-center justify-between gap-2 border-b border-line px-4 py-4">
        <Link href="/app" className="font-display text-lg font-bold text-brand-700">
          SyncSpace
        </Link>
        <button
          type="button"
          className="btn-ghost h-8 w-8 p-0 lg:hidden"
          onClick={() => setOpen(false)}
          aria-label="Close sidebar"
        >
          <X className="h-4 w-4" />
        </button>
      </div>
      <div className="border-b border-line p-3">
        <p className="mb-1.5 px-1 text-[11px] font-semibold uppercase tracking-wide text-ink-subtle">
          Workspace
        </p>
        <WorkspaceSwitcher />
      </div>
      <nav className="flex-1 space-y-4 overflow-y-auto p-3" aria-label="Workspace">
        {groups(workspaceId).map((group) => (
          <div key={group.label}>
            <p className="mb-1 px-3 text-[11px] font-semibold uppercase tracking-wide text-ink-subtle">
              {group.label}
            </p>
            <div className="space-y-0.5">
              {group.items.map((item) => {
                const active = item.exact
                  ? pathname === item.href
                  : pathname === item.href || pathname.startsWith(`${item.href}/`);
                const Icon = item.icon;
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    onClick={() => setOpen(false)}
                    className={cn('nav-link', active && 'nav-link-active')}
                    aria-current={active ? 'page' : undefined}
                  >
                    <Icon className="h-4 w-4 shrink-0" aria-hidden />
                    {item.label}
                  </Link>
                );
              })}
            </div>
          </div>
        ))}
      </nav>
      <div className="border-t border-line p-3">
        <Link href="/app/settings/profile" className="nav-link" onClick={() => setOpen(false)}>
          Profile settings
        </Link>
      </div>
    </div>
  );

  return (
    <>
      <aside className="glass-panel-strong sticky top-0 hidden h-screen w-sidebar shrink-0 overflow-y-auto rounded-none border-y-0 border-l-0 lg:block">
        {nav}
      </aside>
      {open ? (
        <div className="fixed inset-0 z-50 lg:hidden">
          <button
            type="button"
            className="absolute inset-0 bg-ink/40 transition-opacity backdrop-blur-sm"
            aria-label="Close overlay"
            onClick={() => setOpen(false)}
          />
          <aside className="glass-panel-strong absolute inset-y-0 left-0 w-[min(100%,18rem)] animate-fade-in rounded-none border-y-0 border-l-0 shadow-lift">
            {nav}
          </aside>
        </div>
      ) : null}
    </>
  );
}
