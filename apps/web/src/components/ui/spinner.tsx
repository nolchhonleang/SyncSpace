import { cn } from '@/lib/utils';

export function Spinner({ className, label }: { className?: string; label?: string }) {
  return (
    <div className="flex flex-col items-center gap-2" role="status" aria-live="polite">
      <span
        className={cn(
          'inline-block h-5 w-5 animate-spin rounded-full border-2 border-brand-600 border-t-transparent',
          className,
        )}
        aria-hidden
      />
      {label ? <span className="text-sm text-ink-muted">{label}</span> : null}
      {!label ? <span className="sr-only">Loading</span> : null}
    </div>
  );
}
