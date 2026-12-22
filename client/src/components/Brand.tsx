import { Check } from 'lucide-react';
import { Link } from 'react-router-dom';

export function Brand({ to = '/' }: { to?: string }) {
  return (
    <Link to={to} className="group flex items-center gap-2.5 rounded-lg font-bold tracking-tight">
      <span className="brand-mark grid size-9 place-items-center rounded-xl transition-transform duration-200 group-hover:scale-105 group-active:scale-95">
        <Check aria-hidden strokeWidth={3.5} className="size-5" />
      </span>
      <span className="whitespace-nowrap">Grievance Desk</span>
    </Link>
  );
}
