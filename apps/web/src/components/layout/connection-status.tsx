'use client';

import { Wifi, WifiOff, RefreshCw } from 'lucide-react';
import { useUiStore } from '@/stores/ui-store';
import { cn } from '@/lib/utils';

export function ConnectionStatus() {
  const online = useUiStore((s) => s.online);
  const pending = useUiStore((s) => s.pendingSyncCount);

  const label = !online
    ? 'Offline'
    : pending > 0
      ? `Syncing ${pending}`
      : 'Connected';

  return (
    <div
      className={cn(
        'hidden items-center gap-1.5 rounded-md px-2 py-1 text-xs font-medium sm:inline-flex',
        !online
          ? 'bg-danger-soft text-danger'
          : pending > 0
            ? 'bg-warning-soft text-warning'
            : 'bg-success-soft text-success',
      )}
      title={
        !online
          ? 'You are offline. Changes will sync when connectivity returns.'
          : pending > 0
            ? `${pending} pending change(s) waiting to sync`
            : 'Realtime connection healthy'
      }
      aria-live="polite"
    >
      {!online ? (
        <WifiOff className="h-3.5 w-3.5" aria-hidden />
      ) : pending > 0 ? (
        <RefreshCw className="h-3.5 w-3.5 animate-spin" aria-hidden />
      ) : (
        <Wifi className="h-3.5 w-3.5" aria-hidden />
      )}
      <span>{label}</span>
    </div>
  );
}
