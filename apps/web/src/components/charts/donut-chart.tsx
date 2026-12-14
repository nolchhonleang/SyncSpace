'use client';

import { cn } from '@/lib/utils';

export type DonutSlice = {
  id: string;
  label: string;
  value: number;
  color: string;
};

export function DonutChart({
  data,
  size = 160,
  thickness = 18,
  className,
  centerLabel,
  centerValue,
}: {
  data: DonutSlice[];
  size?: number;
  thickness?: number;
  className?: string;
  centerLabel?: string;
  centerValue?: string | number;
}) {
  const total = data.reduce((sum, d) => sum + Math.max(0, d.value), 0);
  const radius = (size - thickness) / 2;
  const circumference = 2 * Math.PI * radius;

  let cursor = 0;
  const segments =
    total === 0
      ? []
      : data
          .filter((d) => d.value > 0)
          .map((d) => {
            const portion = d.value / total;
            const length = portion * circumference;
            const dashoffset = -cursor;
            cursor += length;
            return { ...d, length, dashoffset, portion };
          });

  return (
    <div className={cn('flex flex-col items-center gap-4 sm:flex-row sm:items-center', className)}>
      <div className="relative shrink-0">
        <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} aria-hidden>
          <circle
            cx={size / 2}
            cy={size / 2}
            r={radius}
            fill="none"
            stroke="var(--glass-track)"
            strokeWidth={thickness}
          />
          {segments.map((seg) => (
            <circle
              key={seg.id}
              cx={size / 2}
              cy={size / 2}
              r={radius}
              fill="none"
              stroke={seg.color}
              strokeWidth={thickness}
              strokeDasharray={`${seg.length} ${circumference - seg.length}`}
              strokeDashoffset={seg.dashoffset}
              strokeLinecap="butt"
              transform={`rotate(-90 ${size / 2} ${size / 2})`}
            >
              <title>
                {seg.label}: {seg.value}
              </title>
            </circle>
          ))}
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
          <span className="font-display text-lg font-bold text-ink">{centerValue ?? total}</span>
          {centerLabel ? (
            <span className="text-[10px] uppercase tracking-wide text-ink-subtle">{centerLabel}</span>
          ) : null}
        </div>
      </div>
      <ul className="w-full space-y-2 text-sm">
        {data.map((d) => (
          <li key={d.id} className="flex items-center justify-between gap-3">
            <span className="flex items-center gap-2 text-ink-muted">
              <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: d.color }} />
              {d.label}
            </span>
            <span className="tabular-nums font-medium text-ink">{d.value}</span>
          </li>
        ))}
        {!data.length || total === 0 ? (
          <li className="text-ink-muted">No distribution data yet.</li>
        ) : null}
      </ul>
    </div>
  );
}
