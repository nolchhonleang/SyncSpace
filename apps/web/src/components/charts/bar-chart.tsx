'use client';

import { cn } from '@/lib/utils';

export type BarDatum = {
  id: string;
  label: string;
  value: number;
  color?: string;
};

export function BarChart({
  data,
  height = 180,
  className,
  valueSuffix = '%',
}: {
  data: BarDatum[];
  height?: number;
  className?: string;
  valueSuffix?: string;
}) {
  const max = Math.max(1, ...data.map((d) => d.value));
  const barWidth = data.length ? Math.max(18, Math.min(48, 280 / data.length)) : 24;
  const gap = 14;
  const chartWidth = Math.max(240, data.length * (barWidth + gap) + 24);
  const plotHeight = height - 36;

  if (!data.length) {
    return (
      <p className="py-10 text-center text-sm text-ink-muted">No chart data yet.</p>
    );
  }

  return (
    <div className={cn('w-full overflow-x-auto', className)}>
      <svg
        width={chartWidth}
        height={height}
        viewBox={`0 0 ${chartWidth} ${height}`}
        role="img"
        aria-label="Bar chart"
      >
        {[0.25, 0.5, 0.75, 1].map((tick) => {
          const y = 12 + plotHeight * (1 - tick);
          return (
            <line
              key={tick}
              x1={8}
              x2={chartWidth - 8}
              y1={y}
              y2={y}
              stroke="var(--color-line)"
              strokeDasharray="4 6"
              opacity={0.7}
            />
          );
        })}
        {data.map((d, i) => {
          const h = (d.value / max) * plotHeight;
          const x = 16 + i * (barWidth + gap);
          const y = 12 + plotHeight - h;
          const fill = d.color || 'var(--color-brand-500)';
          return (
            <g key={d.id}>
              <rect
                x={x}
                y={y}
                width={barWidth}
                height={Math.max(2, h)}
                rx={8}
                fill={fill}
                opacity={0.92}
              >
                <title>
                  {d.label}: {d.value}
                  {valueSuffix}
                </title>
              </rect>
              <text
                x={x + barWidth / 2}
                y={height - 8}
                textAnchor="middle"
                className="fill-ink-subtle"
                style={{ fontSize: 10 }}
              >
                {d.label.length > 10 ? `${d.label.slice(0, 9)}…` : d.label}
              </text>
            </g>
          );
        })}
      </svg>
    </div>
  );
}
