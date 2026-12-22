import { useState } from 'react';
import type { Analytics, Count } from '../types';

/** One series, so one hue: length carries the value and each bar is labelled directly. */
export function BarList({ title, data }: { title: string; data: Count[] }) {
  const max = Math.max(1, ...data.map((d) => d.count));
  const total = data.reduce((sum, d) => sum + d.count, 0);
  return (
    <section className="card p-5" aria-label={title}>
      <h2 className="mb-4 font-semibold">{title}</h2>
      <ul className="space-y-1">
        {data.map((d) => {
          const share = total ? Math.round((d.count / total) * 100) : 0;
          return (
            <li key={d.label} className="group row-hover -mx-2 rounded-lg px-2 py-1.5">
              <div className="mb-1 flex justify-between gap-3 text-sm">
                <span>{d.label}</span>
                <span><span className="mr-2 text-muted opacity-0 transition-opacity group-hover:opacity-100">{share}%</span><span className="font-semibold tabular-nums">{d.count}</span></span>
              </div>
              <div className="h-2.5 rounded-r bg-hover">
                <div className="h-full rounded-r transition-[width] duration-200" style={{ width: `${(d.count / max) * 100}%`, background: 'var(--bar)' }} />
              </div>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

const SERIES = [
  { key: 'submitted', label: 'Submitted', color: 'var(--bar)' },
  { key: 'resolved', label: 'Resolved', color: 'var(--bar-alt)' },
] as const;

const monthName = (month: string, style: 'short' | 'long') =>
  new Date(`${month}-01T00:00:00Z`).toLocaleDateString(undefined, { month: style, year: style === 'long' ? 'numeric' : undefined, timeZone: 'UTC' });

/** Picks a round axis step that gives at most five gridlines. */
function axisStep(max: number): number {
  const raw = max / 4;
  const magnitude = 10 ** Math.floor(Math.log10(Math.max(raw, 1)));
  return [1, 2, 5, 10].map((m) => m * magnitude).find((step) => step >= raw)!;
}

const W = 640, H = 240, LEFT = 32, BOTTOM = 28, TOP = 10, BAR = 22, GAP = 2;

export function TrendChart({ data }: { data: Analytics['trend'] }) {
  const [active, setActive] = useState<number | null>(null);
  const max = Math.max(1, ...data.flatMap((d) => [d.submitted, d.resolved]));
  const step = axisStep(max);
  const top = Math.ceil(max / step) * step;
  const plot = H - TOP - BOTTOM;
  const y = (value: number) => TOP + plot * (1 - value / top);
  const slot = (W - LEFT) / data.length;
  const ticks = Array.from({ length: top / step + 1 }, (_, i) => i * step);

  const bar = (x: number, value: number) => {
    if (!value) return '';
    const r = Math.min(4, y(0) - y(value));
    return `M${x},${y(0)}V${y(value) + r}q0,${-r} ${r},${-r}h${BAR - 2 * r}q${r},0 ${r},${r}V${y(0)}Z`;
  };

  return (
    <section className="card p-5" aria-label="Last 6 months">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <h2 className="font-semibold">Last 6 months</h2>
        <ul className="flex gap-4 text-sm">
          {SERIES.map((s) => <li key={s.key} className="flex items-center gap-2"><span aria-hidden className="size-3 rounded-sm" style={{ background: s.color }} />{s.label}</li>)}
        </ul>
      </div>
      <div className="relative">
        <svg viewBox={`0 0 ${W} ${H}`} className="w-full" role="group" aria-label="Complaints submitted and resolved per month">
          {ticks.map((t) => (
            <g key={t}>
              <line x1={LEFT} x2={W} y1={y(t)} y2={y(t)} stroke="var(--line)" />
              <text x={LEFT - 8} y={y(t) + 4} textAnchor="end" fontSize="12" fill="var(--muted)">{t}</text>
            </g>
          ))}
          {data.map((d, i) => {
            const center = LEFT + slot * (i + 0.5);
            return (
              <g
                key={d.month}
                tabIndex={0}
                role="img"
                aria-label={`${monthName(d.month, 'long')}: ${d.submitted} submitted, ${d.resolved} resolved`}
                onPointerEnter={() => setActive(i)}
                onPointerLeave={() => setActive(null)}
                onFocus={() => setActive(i)}
                onBlur={() => setActive(null)}
              >
                <rect x={LEFT + slot * i} y={TOP} width={slot} height={H - TOP} rx="8" fill={active === i ? 'var(--surface-hover)' : 'transparent'} />
                <path d={bar(center - BAR - GAP / 2, d.submitted)} fill={SERIES[0].color} />
                <path d={bar(center + GAP / 2, d.resolved)} fill={SERIES[1].color} />
                <text x={center} y={H - 8} textAnchor="middle" fontSize="13" fill="var(--muted)">{monthName(d.month, 'short')}</text>
              </g>
            );
          })}
        </svg>
        {active !== null && (
          <div
            aria-hidden
            className={`pointer-events-none absolute top-0 z-10 rounded-xl border bg-solid px-3 py-2 text-sm whitespace-nowrap shadow-xl ${active < 3 ? '' : '-translate-x-full'}`}
            style={{ left: `${((LEFT + slot * (active < 3 ? active + 1 : active)) / W) * 100}%` }}
          >
            <p className="font-semibold">{monthName(data[active].month, 'long')}</p>
            {SERIES.map((s) => <p key={s.key} className="flex items-center gap-2"><span className="size-2.5 rounded-sm" style={{ background: s.color }} />{s.label}: {data[active][s.key]}</p>)}
          </div>
        )}
      </div>
      <details className="mt-4 text-sm">
        <summary className="link w-fit">Show as table</summary>
        <table className="mt-3 w-full text-left">
          <thead className="text-muted"><tr>{['Month', 'Submitted', 'Resolved'].map((h) => <th key={h} scope="col" className="py-1.5 font-semibold">{h}</th>)}</tr></thead>
          <tbody className="divide-y">
            {data.map((d) => <tr key={d.month}><td className="py-1.5">{monthName(d.month, 'long')}</td><td className="tabular-nums">{d.submitted}</td><td className="tabular-nums">{d.resolved}</td></tr>)}
          </tbody>
        </table>
      </details>
    </section>
  );
}
