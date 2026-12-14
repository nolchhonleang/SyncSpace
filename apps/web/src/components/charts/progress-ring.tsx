'use client';

import { cn } from '@/lib/utils';

export function ProgressRing({
  value,
  size = 112,
  stroke = 10,
  color = 'var(--color-brand-500)',
  trackColor = 'var(--glass-track)',
  label,
  sublabel,
  className,
}: {
  value: number;
  size?: number;
  stroke?: number;
  color?: string;
  trackColor?: string;
  label?: string;
  sublabel?: string;
  className?: string;
}) {
  const clamped = Math.max(0, Math.min(100, Number.isFinite(value) ? value : 0));
  const radius = (size - stroke) / 2;
  const circumference = 2 * Math.PI * radius;
  const offset = circumference - (clamped / 100) * circumference;

  return (
    <div className={cn('relative inline-flex items-center justify-center', className)}>
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} aria-hidden>
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke={trackColor}
          strokeWidth={stroke}
        />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke={color}
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={offset}
          transform={`rotate(-90 ${size / 2} ${size / 2})`}
          className="transition-[stroke-dashoffset] duration-700 ease-out"
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
        <span className="font-display text-xl font-bold text-ink">{Math.round(clamped)}%</span>
        {label ? <span className="text-[10px] font-medium uppercase tracking-wide text-ink-subtle">{label}</span> : null}
        {sublabel ? <span className="text-[10px] text-ink-muted">{sublabel}</span> : null}
      </div>
      <span className="sr-only">
        {label ?? 'Progress'}: {Math.round(clamped)} percent
      </span>
    </div>
  );
}
