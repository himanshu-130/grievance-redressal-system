import {
  CircleCheck, CircleDot, CirclePlus, CircleX, Download, Files, Flame, Hourglass, Star, Timer, TriangleAlert,
} from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../api';
import { ComplaintList } from '../components/ComplaintList';
import { StatCards, type Stat } from '../components/StatCards';
import { Button, ErrorState, PageHeader } from '../components/ui';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { useLoad, useTitle } from '../hooks';
import type { Role, Stats } from '../types';

function toCards(s: Stats, role: Role): Stat[] {
  const cards: Stat[] = [
    { label: 'Total', value: s.total, icon: Files, filter: '' },
    { label: 'Pending', value: s.pending, icon: Hourglass, filter: '?status=Pending' },
    { label: 'In progress', value: s.inProgress, icon: CircleDot, filter: '?status=In+Progress' },
    { label: 'Resolved', value: s.resolved, icon: CircleCheck, filter: '?status=Resolved' },
    { label: 'Overdue', value: s.overdue, icon: TriangleAlert, filter: '?overdue=1', alert: s.overdue > 0 },
  ];
  if (role === 'student') return cards;
  cards.push(
    { label: 'Rejected', value: s.rejected, icon: CircleX, filter: '?status=Rejected' },
    { label: 'High priority, open', value: s.highPriorityOpen, icon: Flame, filter: '?status=Open&priority=High' },
    { label: 'Average rating', value: s.averageRating === null ? 'None yet' : `${s.averageRating} / 5`, icon: Star },
    { label: 'Average time to resolve', value: s.averageResolutionDays === null ? 'None yet' : `${s.averageResolutionDays} days`, icon: Timer },
  );
  return cards;
}

function ExportButton({ query, total }: { query: string; total: number }) {
  const toast = useToast();
  const [busy, setBusy] = useState(false);
  const run = async () => {
    setBusy(true);
    try {
      await api.exportCsv(query);
      toast.success(`Exported ${total} ${total === 1 ? 'complaint' : 'complaints'}`);
    } catch (err) {
      toast.error((err as Error).message);
    } finally {
      setBusy(false);
    }
  };
  return <Button variant="secondary" onClick={run} busy={busy} disabled={total === 0}>{!busy && <Download aria-hidden className="size-4" />} Export CSV</Button>;
}

export default function DashboardPage() {
  useTitle('Dashboard');
  const user = useAuth().user!;
  const { role } = user;
  const { data, error, reload } = useLoad(() => api.stats(role), role);
  const departments = useLoad(async () => (role === 'admin' ? (await api.departments()).departments : undefined), role);

  const heading = {
    student: { title: 'My complaints', subtitle: `Welcome back, ${user.name}.` },
    staff: { title: user.department?.name ?? 'No department assigned', subtitle: 'Complaints assigned to your department.' },
    admin: { title: 'All complaints', subtitle: 'Every complaint across all departments.' },
  }[role];
  const newComplaint = <Link to="/complaints/new" className="btn btn-primary"><CirclePlus aria-hidden className="size-4" /> New complaint</Link>;

  return (
    <>
      <PageHeader {...heading}>{role === 'student' && newComplaint}</PageHeader>
      {error ? <div className="card mb-8"><ErrorState message={error} onRetry={reload} /></div> : <StatCards stats={data && toCards(data.stats, role)} />}
      <ComplaintList
        role={role}
        departments={departments.data ?? undefined}
        toolbar={role === 'admin' ? (query, total) => <ExportButton query={query} total={total} /> : undefined}
        emptyAction={role === 'student' ? newComplaint : undefined}
      />
    </>
  );
}
