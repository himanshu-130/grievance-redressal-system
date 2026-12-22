import { Search } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { api } from '../api';
import { PriorityBadge, SlaBadge, StatusBadge } from '../components/badges';
import { Timeline } from '../components/Timeline';
import { Button, Field, FormError } from '../components/ui';
import { formatDateTime } from '../format';
import { useTitle } from '../hooks';
import type { TrackedComplaint } from '../types';

export default function TrackPage() {
  useTitle('Track a complaint');
  const [trackingId, setTrackingId] = useState('');
  const [email, setEmail] = useState('');
  const [result, setResult] = useState<TrackedComplaint | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      setResult((await api.track(trackingId, email)).complaint);
    } catch (err) {
      setResult(null);
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="mx-auto max-w-3xl">
      <h1 className="text-3xl font-bold tracking-tight">Track a complaint</h1>
      <p className="mt-1 mb-6 text-muted">Enter the tracking ID and the email address it was submitted with. No login needed.</p>
      <form onSubmit={submit} className="card space-y-4 p-6">
        <FormError message={error} />
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Tracking ID">{(p) => <input {...p} required maxLength={40} placeholder="GRV-2026-ABC234" autoComplete="off" className="field uppercase placeholder:normal-case" value={trackingId} onChange={(e) => setTrackingId(e.target.value)} />}</Field>
          <Field label="Email">{(p) => <input {...p} type="email" required autoComplete="email" className="field" value={email} onChange={(e) => setEmail(e.target.value)} />}</Field>
        </div>
        <Button type="submit" busy={busy}>{!busy && <Search aria-hidden className="size-4" />} Track</Button>
      </form>

      <div aria-live="polite">
        {result && (
          <article className="card animate-rise mt-6 p-6">
            <p className="text-sm text-muted">{result.trackingId}</p>
            <h2 className="mt-0.5 text-xl font-bold break-words">{result.title}</h2>
            <div className="mt-3 flex flex-wrap gap-2">
              <StatusBadge status={result.status} />
              <PriorityBadge priority={result.priority} />
              <SlaBadge state={result.slaState} dueAt={result.dueAt} />
            </div>
            <dl className="my-6 grid gap-4 border-y py-5 text-sm sm:grid-cols-2">
              {[
                ['Department', result.department],
                ['Category', result.category],
                ['Submitted', formatDateTime(result.createdAt)],
                ['Due', formatDateTime(result.dueAt)],
                ['Last updated', formatDateTime(result.updatedAt)],
                ...(result.closedAt ? [['Closed', formatDateTime(result.closedAt)]] : []),
              ].map(([label, value]) => <div key={label}><dt className="text-muted">{label}</dt><dd className="font-semibold">{value}</dd></div>)}
            </dl>
            <h3 className="mb-4 font-semibold">Status timeline</h3>
            <Timeline entries={result.timeline} />
          </article>
        )}
      </div>
    </div>
  );
}
