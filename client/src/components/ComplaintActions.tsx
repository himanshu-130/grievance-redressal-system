import { Star } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { api } from '../api';
import { useLoad } from '../hooks';
import type { Complaint, Status } from '../types';
import { Button, Field } from './ui';

/** Runs an API call that returns the updated complaint. Resolves to false when it failed. */
export type RunAction = (action: () => Promise<{ complaint: Complaint }>, success: string) => Promise<boolean>;
type Props = { complaint: Complaint; run: RunAction };

const ACTION_LABEL: Partial<Record<Status, string>> = { 'In Progress': 'Start progress', Resolved: 'Mark as resolved', Rejected: 'Reject' };

export function StatusForm({ complaint, run, role }: Props & { role: 'staff' | 'admin' }) {
  const [remark, setRemark] = useState('');
  const [pending, setPending] = useState<Status | null>(null);
  const update = async (status: Status) => {
    setPending(status);
    if (await run(() => api.setStatus(role, complaint.id, status, remark), `Status changed to ${status}`)) setRemark('');
    setPending(null);
  };
  return (
    <section className="card p-5" aria-label="Update status">
      <h2 className="mb-4 font-semibold">Update status</h2>
      <Field label="Public remark" hint="Visible to the student and on the tracking page. Required when rejecting.">
        {(p) => <textarea {...p} rows={3} maxLength={1000} className="field" value={remark} onChange={(e) => setRemark(e.target.value)} />}
      </Field>
      <div className="mt-4 flex flex-wrap gap-2">
        {complaint.actions.nextStatuses.map((status) => (
          <Button
            key={status}
            variant={status === 'Rejected' ? 'danger' : 'primary'}
            busy={pending === status}
            disabled={pending !== null || (status === 'Rejected' && !remark.trim())}
            onClick={() => void update(status)}
          >
            {ACTION_LABEL[status]}
          </Button>
        ))}
      </div>
    </section>
  );
}

export function ReassignForm({ complaint, run }: Props) {
  const { data, error, reload } = useLoad(api.departments, 'departments');
  const [choice, setChoice] = useState('');
  const [busy, setBusy] = useState(false);
  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    if (await run(() => api.reassign(complaint.id, Number(choice)), 'Department changed')) setChoice('');
    setBusy(false);
  };
  return (
    <form onSubmit={submit} className="card p-5">
      <h2 className="mb-4 font-semibold">Reassign</h2>
      {error ? (
        <p className="text-sm text-muted">{error} <button type="button" className="link" onClick={reload}>Try again</button></p>
      ) : (
        <>
          <Field label="New department">
            {(p) => (
              <select {...p} required disabled={!data} className="field" value={choice} onChange={(e) => setChoice(e.target.value)}>
                <option value="" disabled>Choose a department</option>
                {data?.departments.filter((d) => d.id !== complaint.department.id).map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
              </select>
            )}
          </Field>
          <Button type="submit" variant="secondary" className="mt-4" busy={busy} disabled={!choice}>Reassign</Button>
        </>
      )}
    </form>
  );
}

export function Stars({ value }: { value: number }) {
  return (
    <span role="img" aria-label={`${value} out of 5 stars`} className="inline-flex gap-0.5 text-accent">
      {[1, 2, 3, 4, 5].map((n) => <Star key={n} className={`size-5 ${n <= value ? 'fill-current' : 'opacity-40'}`} />)}
    </span>
  );
}

export function RatingForm({ complaint, run }: Props) {
  const [rating, setRating] = useState(0);
  const [hover, setHover] = useState(0);
  const [feedback, setFeedback] = useState('');
  const [busy, setBusy] = useState(false);
  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    await run(() => api.rate(complaint.id, rating, feedback), 'Thank you for your rating');
    setBusy(false);
  };
  return (
    <form onSubmit={submit} className="card p-5">
      <fieldset>
        <legend className="mb-2 font-semibold">Rate the resolution</legend>
        <div className="mb-4 flex" onPointerLeave={() => setHover(0)}>
          {[1, 2, 3, 4, 5].map((n) => (
            <label key={n} onPointerEnter={() => setHover(n)} className="cursor-pointer rounded-lg p-1 text-accent transition-transform duration-150 hover:scale-110 active:scale-95 has-focus-visible:outline-2 has-focus-visible:outline-accent">
              <input type="radio" name="rating" value={n} required checked={rating === n} onChange={() => setRating(n)} className="sr-only" />
              <Star aria-hidden className={`size-8 transition-colors duration-150 ${n <= (hover || rating) ? 'fill-current' : ''}`} />
              <span className="sr-only">{n} {n === 1 ? 'star' : 'stars'}</span>
            </label>
          ))}
        </div>
      </fieldset>
      <Field label="Feedback (optional)">
        {(p) => <textarea {...p} rows={3} maxLength={1000} className="field" value={feedback} onChange={(e) => setFeedback(e.target.value)} />}
      </Field>
      <Button type="submit" className="mt-4" busy={busy} disabled={!rating}>Submit rating</Button>
    </form>
  );
}

const ROLE_LABEL = { student: 'Student', staff: 'Department officer', admin: 'Administrator' };

export function CommentThread({ complaint, run, userId }: Props & { userId: number }) {
  const [body, setBody] = useState('');
  const [busy, setBusy] = useState(false);
  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    if (await run(() => api.comment(complaint.id, body), 'Comment added')) setBody('');
    setBusy(false);
  };
  return (
    <section className="card p-5 sm:p-6" aria-label="Comments">
      <h2 className="mb-4 font-semibold">Comments ({complaint.comments.length})</h2>
      {complaint.comments.length === 0 && <p className="mb-4 text-sm text-muted">No comments yet.</p>}
      <ul className="space-y-3">
        {complaint.comments.map((c) => (
          <li key={c.id} className={`max-w-[90%] rounded-2xl border px-4 py-3 ${c.authorId === userId ? 'ml-auto bg-accent-soft' : 'bg-surface'}`}>
            <p className="text-sm"><span className="font-semibold">{c.authorId === userId ? 'You' : c.author}</span> <span className="text-muted">· {ROLE_LABEL[c.authorRole]}</span></p>
            <p className="mt-1 break-words whitespace-pre-line">{c.body}</p>
            <time dateTime={c.createdAt} className="mt-1 block text-xs text-muted">{new Date(c.createdAt).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' })}</time>
          </li>
        ))}
      </ul>
      {complaint.actions.comment && (
        <form onSubmit={submit} className="mt-5 border-t pt-5">
          <Field label="Add a comment" hint="Only the student, the assigned department and administrators can read this.">
            {(p) => <textarea {...p} required rows={3} maxLength={2000} className="field" value={body} onChange={(e) => setBody(e.target.value)} />}
          </Field>
          <Button type="submit" className="mt-3" busy={busy} disabled={!body.trim()}>Post comment</Button>
        </form>
      )}
    </section>
  );
}
