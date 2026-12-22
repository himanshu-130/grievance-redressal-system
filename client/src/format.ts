import type { SlaState } from './types';

export const formatDate = (iso: string) =>
  new Date(iso).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' });

export const formatDateTime = (iso: string) =>
  new Date(iso).toLocaleString(undefined, { day: 'numeric', month: 'short', year: 'numeric', hour: 'numeric', minute: '2-digit' });

export const formatSize = (bytes: number) =>
  bytes < 1024 * 1024 ? `${Math.max(1, Math.round(bytes / 1024))} KB` : `${(bytes / 1024 / 1024).toFixed(1)} MB`;

const plural = (n: number, unit: string) => `${n} ${unit}${n === 1 ? '' : 's'}`;

function duration(ms: number): string {
  const hours = Math.floor(Math.abs(ms) / 3_600_000);
  if (hours < 1) return 'less than an hour';
  return hours < 24 ? plural(hours, 'hour') : plural(Math.floor(hours / 24), 'day');
}

export function timeAgo(iso: string): string {
  const ms = Date.now() - Date.parse(iso);
  return ms < 60_000 ? 'just now' : ms < 3_600_000 ? `${Math.floor(ms / 60_000)} min ago` : `${duration(ms)} ago`;
}

export function slaLabel(state: SlaState, dueAt: string): string {
  const left = Date.parse(dueAt) - Date.now();
  switch (state) {
    case 'overdue':
      return `Overdue by ${duration(left)}`;
    case 'due_soon':
    case 'on_track':
      return `Due in ${duration(left)}`;
    case 'met':
      return 'Resolved on time';
    case 'breached':
      return 'Resolved late';
    default:
      return 'Closed';
  }
}
