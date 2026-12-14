'use client';

import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { useEffect, useState, type ReactNode } from 'react';
import { useAuthStore } from '@/stores/auth-store';
import { useUiStore } from '@/stores/ui-store';
import { flushQueue, listQueued } from '@/lib/offline/queue';
import { useWorkspaceStore } from '@/stores/workspace-store';
import { ToastHost } from '@/components/ui/toast-host';
import { useToastStore } from '@/stores/toast-store';

function AppEffects() {
  const hydrate = useAuthStore((s) => s.hydrate);
  const hydrateTheme = useUiStore((s) => s.hydrateTheme);
  const setOnline = useUiStore((s) => s.setOnline);
  const setPendingSyncCount = useUiStore((s) => s.setPendingSyncCount);
  const workspaceId = useWorkspaceStore((s) => s.currentWorkspaceId);

  useEffect(() => {
    void hydrate();
    hydrateTheme();
    setOnline(navigator.onLine);

    const onOnline = () => {
      setOnline(true);
      if (workspaceId) {
        void flushQueue(workspaceId).then(async () => {
          const remaining = await listQueued(workspaceId);
          setPendingSyncCount(remaining.length);
          if (remaining.length === 0) {
            useToastStore.getState().success('Back online', 'Pending changes synced.');
          } else {
            useToastStore
              .getState()
              .info('Back online', `${remaining.length} change(s) still waiting to sync.`);
          }
        });
      } else {
        useToastStore.getState().info('Back online');
      }
    };
    const onOffline = () => {
      setOnline(false);
      useToastStore
        .getState()
        .warning('You are offline', 'Supported changes will queue until reconnect.');
    };

    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, [hydrate, hydrateTheme, setOnline, setPendingSyncCount, workspaceId]);

  useEffect(() => {
    if (!workspaceId) return;
    void listQueued(workspaceId).then((items) => setPendingSyncCount(items.length));
  }, [workspaceId, setPendingSyncCount]);

  return null;
}

export function Providers({ children }: { children: ReactNode }) {
  const [client] = useState(
    () =>
      new QueryClient({
        defaultOptions: {
          queries: {
            staleTime: 20_000,
            retry: 1,
            refetchOnWindowFocus: false,
          },
        },
      }),
  );

  return (
    <QueryClientProvider client={client}>
      <AppEffects />
      {children}
      <ToastHost />
    </QueryClientProvider>
  );
}
