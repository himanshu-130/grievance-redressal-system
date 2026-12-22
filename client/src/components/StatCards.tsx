import type { LucideIcon } from 'lucide-react';
import { Link } from 'react-router-dom';

export interface Stat {
  label: string;
  value: string | number;
  icon: LucideIcon;
  /** Query string that filters the list on the same page. */
  filter?: string;
  alert?: boolean;
}

export function StatCards({ stats }: { stats: Stat[] | null }) {
  if (!stats) {
    return <div role="status" aria-label="Loading statistics" className="mb-8 grid grid-cols-2 gap-3 lg:grid-cols-4">{[0, 1, 2, 3].map((i) => <div key={i} className="skeleton h-24" />)}</div>;
  }
  return (
    <ul className="mb-8 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
      {stats.map(({ label, value, icon: Icon, filter, alert }) => {
        const body = (
          <>
            <span className="flex items-center justify-between gap-2 text-sm text-muted">{label}<Icon aria-hidden className={`size-4 shrink-0 ${alert ? 'text-danger' : 'text-accent'}`} /></span>
            <span className={`mt-1 block text-2xl font-bold ${alert ? 'text-danger' : ''}`}>{value}</span>
          </>
        );
        return (
          <li key={label}>
            {filter === undefined ? (
              <div className="card card-hover h-full p-4">{body}</div>
            ) : (
              <Link to={{ search: filter }} preventScrollReset className="card card-hover block h-full p-4" aria-label={`${label}: ${value}. Show these complaints`}>{body}</Link>
            )}
          </li>
        );
      })}
    </ul>
  );
}
