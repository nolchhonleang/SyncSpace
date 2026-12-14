'use client';

import { cn } from '@/lib/utils';

export function RangeProgress({
  value,
  max = 100,
  label,
  detail,
  color = 'var(--color-brand-500)',
  className,
  showValue = true,
}: {
  value: number;
  max?: number;
  label?: string;
  detail?: string;
  color?: string;
  className?: string;
  showValue?: boolean;
}) {
  const safeMax = max > 0 ? max : 100;
  const pct = Math.max(0, Math.min(100, (value / safeMax) * 100));

  return (
    <div className={cn('space-y-1.5', className)}>
      {(label || showValue) && (
        <div className="flex items-center justify-between gap-3 text-sm">
          <div className="min-w-0">
            {label ? <p className="truncate font-medium text-ink">{label}</p> : null}
            {detail ? <p className="truncate text-xs text-ink-subtle">{detail}</p> : null}
          </div>
          {showValue ? (
            <span className="shrink-0 tabular-nums text-ink-muted">{Math.round(pct)}%</span>
          ) : null}
        </div>
      )}
      <div
        className="range-track"
        role="progressbar"
        aria-valuenow={Math.round(pct)}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-label={label ?? 'Progress'}
      >
        <div
          className="range-fill"
          style={{
            width: `${pct}%`,
            background: `linear-gradient(90deg, ${color}, color-mix(in srgb, ${color} 70%, white))`,
          }}
        />
      </div>
    </div>
  );
}
