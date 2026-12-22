import { CircleCheck, Paperclip, Upload, X } from 'lucide-react';
import { useRef, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../api';
import { Button, CopyButton, Field, FormError, PageHeader } from '../components/ui';
import { formatDateTime, formatSize } from '../format';
import { useTitle } from '../hooks';
import { CATEGORIES, PRIORITIES, type Complaint, type Priority } from '../types';

const MAX_BYTES = 5 * 1024 * 1024;
const ACCEPT = ['image/png', 'image/jpeg', 'image/gif', 'image/webp', 'application/pdf'];
const DUE: Record<Priority, string> = { Low: '10 days', Medium: '5 days', High: '2 days' };
const EMPTY = { category: '', priority: 'Medium' as Priority, title: '', description: '' };

export default function NewComplaintPage() {
  useTitle('New complaint');
  const [form, setForm] = useState(EMPTY);
  const [file, setFile] = useState<File | null>(null);
  const [fileError, setFileError] = useState<string>();
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [created, setCreated] = useState<Complaint | null>(null);
  const input = useRef<HTMLInputElement>(null);

  const chooseFile = (next: File | null) => {
    const problem = !next ? undefined
      : !ACCEPT.includes(next.type) ? 'Choose a PNG, JPG, GIF, WebP or PDF file.'
      : next.size > MAX_BYTES ? 'The file must be 5 MB or smaller.'
      : undefined;
    setFileError(problem);
    setFile(problem ? null : next);
    if (input.current) input.current.value = '';
  };

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    const body = new FormData();
    Object.entries(form).forEach(([key, value]) => body.set(key, value));
    if (file) body.set('attachment', file);
    try {
      setCreated((await api.createComplaint(body)).complaint);
      window.scrollTo(0, 0);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  };

  if (created) {
    return (
      <div role="status" className="card animate-rise mx-auto max-w-lg p-8 text-center">
        <CircleCheck aria-hidden className="mx-auto size-12 text-accent" />
        <h1 className="mt-4 text-2xl font-bold">Complaint submitted</h1>
        <p className="mt-1 text-muted">It is now with {created.department.name}, due by {formatDateTime(created.dueAt)}.</p>
        <p className="mt-6 text-sm text-muted">Your tracking ID</p>
        <div className="mt-1 flex items-center justify-center gap-3">
          <strong className="text-xl tracking-wide sm:text-2xl">{created.trackingId}</strong>
          <CopyButton text={created.trackingId} label="Copy tracking ID" />
        </div>
        <div className="mt-8 flex flex-wrap justify-center gap-3">
          <Link to={`/complaints/${created.id}`} className="btn btn-primary">View complaint</Link>
          <Button variant="secondary" onClick={() => { setCreated(null); setForm(EMPTY); setFile(null); }}>Submit another</Button>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-2xl">
      <PageHeader title="New complaint" subtitle="The category decides which department receives it." />
      <form onSubmit={submit} className="card space-y-5 p-6">
        <FormError message={error} />
        <div className="grid gap-5 sm:grid-cols-2">
          <Field label="Category">
            {(p) => (
              <select {...p} required className="field" value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })}>
                <option value="" disabled>Choose a category</option>
                {CATEGORIES.map((c) => <option key={c}>{c}</option>)}
              </select>
            )}
          </Field>
          <Field label="Priority" hint={`Due within ${DUE[form.priority]}.`}>
            {(p) => (
              <select {...p} className="field" value={form.priority} onChange={(e) => setForm({ ...form, priority: e.target.value as Priority })}>
                {PRIORITIES.map((v) => <option key={v}>{v}</option>)}
              </select>
            )}
          </Field>
        </div>
        <Field label="Title" hint="A short summary, 5 to 120 characters.">
          {(p) => <input {...p} required minLength={5} maxLength={120} className="field" value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} />}
        </Field>
        <Field label="Description" hint={`Say what happened, where and since when. At least 20 characters (${form.description.length}/4000).`}>
          {(p) => <textarea {...p} required minLength={20} maxLength={4000} rows={6} className="field" value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} />}
        </Field>
        <Field label="Attachment (optional)" hint="One image or PDF, up to 5 MB." error={fileError}>
          {(p) => (
            <>
              <input {...p} ref={input} type="file" accept={ACCEPT.join(',')} className="peer sr-only" onChange={(e) => chooseFile(e.target.files?.[0] ?? null)} />
              {file ? (
                <div className="flex items-center gap-3 rounded-xl border px-4 py-2">
                  <Paperclip aria-hidden className="size-4 shrink-0 text-accent" />
                  <span className="min-w-0 flex-1 truncate text-sm">{file.name} ({formatSize(file.size)})</span>
                  <button type="button" className="icon-btn" aria-label="Remove attachment" onClick={() => chooseFile(null)}><X className="size-4" /></button>
                </div>
              ) : (
                <label htmlFor={p.id} className="btn btn-secondary cursor-pointer peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-accent"><Upload aria-hidden className="size-4" /> Choose file</label>
              )}
            </>
          )}
        </Field>
        <div className="flex justify-end gap-3 border-t pt-5">
          <Link to="/dashboard" className="btn btn-secondary">Cancel</Link>
          <Button type="submit" busy={busy}>Submit complaint</Button>
        </div>
      </form>
    </div>
  );
}
