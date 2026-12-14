'use client';

import { WifiOff } from 'lucide-react';
import { useUiStore } from '@/stores/ui-store';

export function OfflineBanner() {
  const online = useUiStore((s) => s.online);
  const pending = useUiStore((s) => s.pendingSyncCount);

  if (online && pending === 0) return null;

  return (
    <div
      className={`flex items-center justify-center gap-2 px-4 py-2 text-sm ${
        online
          ? 'bg-warning-soft text-warning'
          : 'bg-danger-soft text-danger'
      }`}
    >
      {!online ? <WifiOff className="h-4 w-4" /> : null}
      {!online
        ? 'You are offline. Changes will sync when you reconnect.'
        : `${pending} change${pending === 1 ? '' : 's'} waiting to sync…`}
    </div>
  );
}
