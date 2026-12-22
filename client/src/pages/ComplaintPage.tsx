import { ArrowLeft, Download, Trash2, Undo2 } from 'lucide-react';
import { useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { api } from '../api';
import { PriorityBadge, SlaBadge, StatusBadge } from '../components/badges';
import { CommentThread, RatingForm, ReassignForm, Stars, StatusForm, type RunAction } from '../components/ComplaintActions';
import { Timeline } from '../components/Timeline';
import { Button, ConfirmModal, CopyButton, ErrorState, Skeleton } from '../components/ui';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { formatDateTime, formatSize } from '../format';
import { useLoad, useTitle } from '../hooks';

export default function ComplaintPage() {
  const { id = '' } = useParams();
  const user = useAuth().user!;
  const toast = useToast();
  const navigate = useNavigate();
  const { data, setData, error, reload } = useLoad(() => api.complaint(id), id);
  const [confirm, setConfirm] = useState<'withdraw' | 'delete' | null>(null);
  const [busy, setBusy] = useState(false);
  const current = data && String(data.complaint.id) === id ? data.complaint : null;
  useTitle(current?.trackingId ?? 'Complaint');

  // Opened from a list: go back so its filters are kept. Opened directly: go to the dashboard.
  const back = () => (window.history.state?.idx > 0 ? navigate(-1) : navigate('/dashboard'));
  const backButton = <Button variant="secondary" small onClick={back}><ArrowLeft aria-hidden className="size-4" /> Back</Button>;

  if (error) return <>{backButton}<div className="card mt-6"><ErrorState message={error} onRetry={reload} /></div></>;
  if (!current) return <div className="card"><Skeleton rows={6} /></div>;
  const c = current;

  const run: RunAction = async (action, success) => {
    try {
      setData(await action());
      toast.success(success);
      return true;
    } catch (err) {
      toast.error((err as Error).message);
      return false;
    }
  };

  const confirmAction = async () => {
    setBusy(true);
    if (confirm === 'withdraw') {
      await run(() => api.withdraw(c.id), 'Complaint withdrawn');
    } else {
      try {
        await api.deleteComplaint(c.id);
        toast.success(`${c.trackingId} deleted`);
        navigate('/dashboard', { replace: true });
      } catch (err) {
        toast.error((err as Error).message);
      }
    }
    setBusy(false);
    setConfirm(null);
  };

  const downloadAttachment = async () => {
    try {
      await api.downloadAttachment(c.id, c.attachment!.name);
    } catch (err) {
      toast.error((err as Error).message);
    }
  };

  const details: [string, string][] = [
    ['Department', c.department.name],
    ['Category', c.category],
    ...(user.role === 'student' ? [] : ([['Student', c.student.name], ['Email', c.student.email]] as [string, string][])),
    ['Submitted', formatDateTime(c.createdAt)],
    ['Due', formatDateTime(c.dueAt)],
    ...(c.closedAt ? ([['Closed', formatDateTime(c.closedAt)]] as [string, string][]) : []),
  ];

  return (
    <>
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        {backButton}
        <div className="flex gap-2">
          {c.actions.withdraw && <Button variant="danger" small onClick={() => setConfirm('withdraw')}><Undo2 aria-hidden className="size-4" /> Withdraw</Button>}
          {c.actions.remove && <Button variant="danger" small onClick={() => setConfirm('delete')}><Trash2 aria-hidden className="size-4" /> Delete</Button>}
        </div>
      </div>

      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_21rem]">
        <div className="space-y-6">
          <article className="card p-5 sm:p-6">
            <div className="flex items-center gap-2 text-muted">{c.trackingId}<CopyButton text={c.trackingId} label="Copy tracking ID" /></div>
            <h1 className="mt-2 text-2xl font-bold tracking-tight break-words">{c.title}</h1>
            <div className="mt-3 flex flex-wrap gap-2">
              <StatusBadge status={c.status} />
              <PriorityBadge priority={c.priority} />
              <SlaBadge state={c.slaState} dueAt={c.dueAt} />
            </div>
            <p className="mt-5 leading-relaxed break-words whitespace-pre-line">{c.description}</p>
            {c.attachment && (
              <Button variant="secondary" className="mt-5 max-w-full" onClick={downloadAttachment}>
                <Download aria-hidden className="size-4 shrink-0" /><span className="truncate">{c.attachment.name}</span><span className="text-muted">{formatSize(c.attachment.size)}</span>
              </Button>
            )}
          </article>
          <CommentThread complaint={c} run={run} userId={user.id} />
        </div>

        <div className="space-y-6">
          {user.role !== 'student' && c.actions.nextStatuses.length > 0 && <StatusForm complaint={c} run={run} role={user.role} />}
          {c.actions.rate && <RatingForm complaint={c} run={run} />}
          {c.rating !== null && (
            <section className="card p-5" aria-label="Student rating">
              <h2 className="mb-2 font-semibold">Student rating</h2>
              <Stars value={c.rating} />
              {c.feedback && <p className="mt-2 break-words whitespace-pre-line">{c.feedback}</p>}
            </section>
          )}
          <section className="card p-5" aria-label="Details">
            <h2 className="mb-4 font-semibold">Details</h2>
            <dl className="space-y-3 text-sm">
              {details.map(([label, value]) => <div key={label} className="flex justify-between gap-4"><dt className="text-muted">{label}</dt><dd className="min-w-0 text-right font-semibold break-words">{value}</dd></div>)}
            </dl>
          </section>
          {c.actions.reassign && <ReassignForm complaint={c} run={run} />}
          <section className="card p-5" aria-label="Activity">
            <h2 className="mb-4 font-semibold">Activity</h2>
            <Timeline entries={c.timeline} />
          </section>
        </div>
      </div>

      <ConfirmModal
        open={confirm !== null}
        onClose={() => setConfirm(null)}
        onConfirm={confirmAction}
        busy={busy}
        title={confirm === 'delete' ? 'Delete this complaint?' : 'Withdraw this complaint?'}
        text={confirm === 'delete'
          ? `${c.trackingId} will be removed with its comments, activity and attachment. This cannot be undone.`
          : 'The department will stop working on it. You cannot reopen a withdrawn complaint, but you can submit a new one.'}
        action={confirm === 'delete' ? 'Delete complaint' : 'Withdraw complaint'}
      />
    </>
  );
}
