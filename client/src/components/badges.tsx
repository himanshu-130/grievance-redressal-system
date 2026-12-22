import {
  ChevronDown, ChevronUp, CircleCheck, CircleDot, CircleMinus, CircleX, Clock, Equal, Hourglass, TriangleAlert, type LucideIcon,
} from 'lucide-react';
import type { CSSProperties } from 'react';
import { slaLabel } from '../format';
import type { Priority, SlaState, Status } from '../types';

type Tone = 'amber' | 'blue' | 'green' | 'red' | 'gray';

export function Badge({ tone, icon: Icon, children }: { tone: Tone; icon: LucideIcon; children: string }) {
  return (
    <span className="badge" style={{ '--tone': `var(--${tone})` } as CSSProperties}>
      <Icon aria-hidden className="size-3.5" />
      {children}
    </span>
  );
}

const STATUS: Record<Status, [Tone, LucideIcon]> = {
  Pending: ['amber', Hourglass],
  'In Progress': ['blue', CircleDot],
  Resolved: ['green', CircleCheck],
  Rejected: ['red', CircleX],
  Withdrawn: ['gray', CircleMinus],
};
const PRIORITY: Record<Priority, [Tone, LucideIcon]> = {
  High: ['red', ChevronUp],
  Medium: ['amber', Equal],
  Low: ['gray', ChevronDown],
};
const SLA: Record<SlaState, [Tone, LucideIcon]> = {
  overdue: ['red', TriangleAlert],
  due_soon: ['amber', Clock],
  on_track: ['green', Clock],
  met: ['green', CircleCheck],
  breached: ['amber', TriangleAlert],
  closed: ['gray', CircleMinus],
};

export function StatusBadge({ status }: { status: Status }) {
  const [tone, icon] = STATUS[status];
  return <Badge tone={tone} icon={icon}>{status}</Badge>;
}

export function PriorityBadge({ priority }: { priority: Priority }) {
  const [tone, icon] = PRIORITY[priority];
  return <Badge tone={tone} icon={icon}>{`${priority} priority`}</Badge>;
}

export function SlaBadge({ state, dueAt }: { state: SlaState; dueAt: string }) {
  const [tone, icon] = SLA[state];
  return <Badge tone={tone} icon={icon}>{slaLabel(state, dueAt)}</Badge>;
}
