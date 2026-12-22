import { ArrowRightLeft, FilePlus2, Flag, MessageSquare, Star, type LucideIcon } from 'lucide-react';
import { formatDateTime } from '../format';
import type { TimelineEntry } from '../types';

const ICONS: Record<TimelineEntry['type'], LucideIcon> = {
  created: FilePlus2,
  assigned: ArrowRightLeft,
  status: Flag,
  comment: MessageSquare,
  rating: Star,
};

export function Timeline({ entries }: { entries: TimelineEntry[] }) {
  return (
    <ol>
      {entries.map((entry, i) => {
        const Icon = ICONS[entry.type];
        return (
          <li key={entry.id} className="relative flex gap-3 pb-6 last:pb-0">
            {i < entries.length - 1 && <span aria-hidden className="absolute top-8 bottom-0 left-4 w-px bg-line" />}
            <span className="grid size-8 shrink-0 place-items-center rounded-full bg-accent-soft text-accent"><Icon aria-hidden className="size-4" /></span>
            <div className="min-w-0 flex-1 pt-1">
              <p className="text-sm font-semibold">{entry.message}</p>
              <p className="text-xs text-muted">{formatDateTime(entry.createdAt)}{entry.actor && ` · ${entry.actor}`}</p>
              {entry.remark && <p className="mt-2 rounded-lg border bg-surface px-3 py-2 text-sm break-words whitespace-pre-line">{entry.remark}</p>}
            </div>
          </li>
        );
      })}
    </ol>
  );
}
