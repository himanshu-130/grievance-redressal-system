import { ArrowRight, BellRing, ClipboardPen, Search, Star } from 'lucide-react';
import { Link } from 'react-router-dom';
import { api } from '../api';
import { ErrorState } from '../components/ui';
import { useAuth } from '../context/AuthContext';
import { useLoad, useTitle } from '../hooks';

const STEPS = [
  { icon: ClipboardPen, title: 'Submit', text: 'Choose a category and priority, describe the problem and attach a photo or PDF if it helps.' },
  { icon: BellRing, title: 'Follow', text: 'The right department is assigned at once. You get a tracking ID, a due date and a notification for every update.' },
  { icon: Star, title: 'Rate', text: 'When the complaint is resolved, rate the outcome so departments know what worked.' },
];

export default function LandingPage() {
  useTitle('Campus complaints, resolved');
  const { user } = useAuth();
  const { data, error, reload } = useLoad(api.publicStats, 'public-stats');
  const s = data?.stats;
  const figures = [
    { label: 'Complaints received', value: s?.total },
    { label: 'Resolved', value: s?.resolved },
    { label: 'Average days to resolve', value: s && (s.averageResolutionDays ?? 'None yet') },
    { label: 'Average rating out of 5', value: s && (s.averageRating ?? 'None yet') },
  ];

  return (
    <>
      <section className="py-10 sm:py-16">
        <h1 className="max-w-3xl text-4xl leading-tight font-extrabold tracking-tight text-balance sm:text-6xl">
          Campus problems, <span className="gradient-text">answered on time.</span>
        </h1>
        <p className="mt-5 max-w-xl text-lg text-muted">
          Report an issue once. It goes to the right department with a deadline, and you can see every step until it is settled.
        </p>
        <div className="mt-8 flex flex-wrap gap-3">
          <Link to={user ? '/dashboard' : '/register'} className="btn btn-primary">{user ? 'Go to dashboard' : 'Create a student account'} <ArrowRight aria-hidden className="size-4" /></Link>
          <Link to="/track" className="btn btn-secondary"><Search aria-hidden className="size-4" /> Track a complaint</Link>
        </div>
        {!user && <p className="mt-4 text-sm text-muted">Already registered, or a staff member? <Link to="/login" className="link">Log in</Link></p>}
      </section>

      <section aria-label="Live statistics" className="card">
        {error ? (
          <ErrorState message={error} onRetry={reload} />
        ) : (
          <dl className="grid grid-cols-2 gap-x-4 gap-y-8 p-6 sm:p-8 lg:grid-cols-4">
            {figures.map((f) => (
              <div key={f.label} className="flex flex-col-reverse justify-end">
                <dt className="mt-1 text-sm text-muted">{f.label}</dt>
                <dd className="text-3xl font-bold sm:text-4xl">{f.value ?? <span className="skeleton block h-9 w-16" />}</dd>
              </div>
            ))}
          </dl>
        )}
      </section>

      <section className="py-16">
        <h2 className="text-2xl font-bold tracking-tight sm:text-3xl">How it works</h2>
        <ol className="mt-6 grid gap-4 md:grid-cols-3">
          {STEPS.map(({ icon: Icon, title, text }, i) => (
            <li key={title} className="card card-hover p-6">
              <span className="grid size-11 place-items-center rounded-xl bg-accent-soft text-accent"><Icon aria-hidden className="size-5" /></span>
              <h3 className="mt-4 text-lg font-semibold">{i + 1}. {title}</h3>
              <p className="mt-1.5 text-muted">{text}</p>
            </li>
          ))}
        </ol>
      </section>
    </>
  );
}
