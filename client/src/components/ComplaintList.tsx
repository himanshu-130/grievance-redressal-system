import { FilterX, Inbox, Search, SearchX } from 'lucide-react';
import { useEffect, useState, type ReactNode } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { api } from '../api';
import { formatDate } from '../format';
import { useLoad } from '../hooks';
import { CATEGORIES, PRIORITIES, STATUSES, type ComplaintSummary, type Department, type Role } from '../types';
import { PriorityBadge, SlaBadge, StatusBadge } from './badges';
import { Button, EmptyState, ErrorState, Pagination, Skeleton } from './ui';

const FILTER_KEYS = ['search', 'category', 'status', 'priority', 'department', 'overdue'];

function FilterSelect({ label, value, onChange, children }: { label: string; value: string; onChange: (value: string) => void; children: ReactNode }) {
  return <select aria-label={label} value={value} onChange={(e) => onChange(e.target.value)} className="field">{children}</select>;
}

/** Filters live in the URL, so stat cards can link to them and Back restores them. */
export function ComplaintList({ role, departments, toolbar, emptyAction }: {
  role: Role;
  departments?: Department[];
  toolbar?: (query: string, total: number) => ReactNode;
  emptyAction?: ReactNode;
}) {
  const [params, setParams] = useSearchParams();
  const query = params.toString();
  const { data, error, loading, reload } = useLoad(() => api.complaints(role, query), query);
  const get = (key: string) => params.get(key) ?? '';
  const filtered = FILTER_KEYS.some((key) => params.has(key));

  const set = (key: string, value: string) =>
    setParams((previous) => {
      const next = new URLSearchParams(previous);
      if (value) next.set(key, value);
      else next.delete(key);
      if (key !== 'page') next.delete('page');
      return next;
    }, { replace: true, preventScrollReset: true });

  // Search is typed locally and applied after a short pause.
  const urlSearch = get('search');
  const [search, setSearch] = useState(urlSearch);
  useEffect(() => setSearch(urlSearch), [urlSearch]);
  useEffect(() => {
    if (search.trim() === urlSearch) return;
    const timer = setTimeout(() => set('search', search.trim()), 300);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [search, urlSearch]);

  const people = role !== 'student';

  return (
    <section aria-label="Complaints" className="card overflow-hidden">
      <div className="space-y-3 border-b p-4">
        <div className="flex flex-wrap items-center gap-3">
          <div className="relative min-w-56 flex-1">
            <Search aria-hidden className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-muted" />
            <input
              type="search"
              aria-label="Search complaints"
              placeholder={people ? 'Search title, ID or student' : 'Search title or ID'}
              maxLength={100}
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="field pl-10"
            />
          </div>
          {toolbar?.(query, data?.total ?? 0)}
        </div>
        <div className="grid grid-cols-2 gap-3 md:grid-cols-[repeat(auto-fit,minmax(9rem,1fr))]">
          <FilterSelect label="Status" value={get('status')} onChange={(v) => set('status', v)}>
            <option value="">All statuses</option>
            <option value="Open">All open</option>
            {STATUSES.map((s) => <option key={s}>{s}</option>)}
          </FilterSelect>
          <FilterSelect label="Category" value={get('category')} onChange={(v) => set('category', v)}>
            <option value="">All categories</option>
            {CATEGORIES.map((c) => <option key={c}>{c}</option>)}
          </FilterSelect>
          <FilterSelect label="Priority" value={get('priority')} onChange={(v) => set('priority', v)}>
            <option value="">All priorities</option>
            {PRIORITIES.map((p) => <option key={p}>{p}</option>)}
          </FilterSelect>
          {departments && (
            <FilterSelect label="Department" value={get('department')} onChange={(v) => set('department', v)}>
              <option value="">All departments</option>
              {departments.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
            </FilterSelect>
          )}
          <FilterSelect label="Deadline" value={get('overdue')} onChange={(v) => set('overdue', v)}>
            <option value="">Any deadline</option>
            <option value="1">Overdue only</option>
          </FilterSelect>
          <FilterSelect label="Sort by" value={get('sort') || 'newest'} onChange={(v) => set('sort', v === 'newest' ? '' : v)}>
            <option value="newest">Newest first</option>
            <option value="oldest">Oldest first</option>
            <option value="due">Due soonest</option>
            <option value="priority">Highest priority</option>
            <option value="updated">Recently updated</option>
          </FilterSelect>
        </div>
      </div>

      {error ? (
        <ErrorState message={error} onRetry={reload} />
      ) : !data ? (
        <Skeleton />
      ) : data.items.length === 0 ? (
        filtered ? (
          <EmptyState icon={SearchX} title="No matching complaints" text="Try a different search or remove some filters.">
            <Button variant="secondary" onClick={() => setParams({}, { replace: true })}><FilterX aria-hidden className="size-4" /> Clear filters</Button>
          </EmptyState>
        ) : (
          <EmptyState icon={Inbox} title="No complaints yet" text={role === 'student' ? 'When you submit a complaint, you can follow its progress here.' : 'New complaints will appear here as soon as they are submitted.'}>
            {emptyAction}
          </EmptyState>
        )
      ) : (
        <div aria-busy={loading} className={`transition-opacity ${loading ? 'opacity-60' : ''}`}>
          <Table items={data.items} people={people} showDepartment={role !== 'staff'} />
          <Cards items={data.items} people={people} showDepartment={role !== 'staff'} />
          <div className="flex min-h-16 flex-wrap items-center justify-between gap-3 border-t px-4 py-3">
            <p className="text-sm text-muted" role="status">
              {data.total} {data.total === 1 ? 'complaint' : 'complaints'}
              {filtered && <> · <button type="button" className="link" onClick={() => setParams({}, { replace: true })}>Clear filters</button></>}
            </p>
            <Pagination page={data.page} pages={data.pages} onChange={(p) => set('page', String(p))} />
          </div>
        </div>
      )}
    </section>
  );
}

type RowsProps = { items: ComplaintSummary[]; people: boolean; showDepartment: boolean };

function Table({ items, people, showDepartment }: RowsProps) {
  return (
    <table className="hidden w-full text-left text-sm md:table">
      <thead className="border-b text-muted">
        <tr>
          {['Complaint', showDepartment ? 'Department' : 'Category', 'Priority', 'Status', 'Deadline'].map((h) => <th key={h} scope="col" className="px-4 py-3 font-semibold">{h}</th>)}
        </tr>
      </thead>
      <tbody className="divide-y">
        {items.map((c) => (
          <tr key={c.id} className="row-hover relative">
            <td className="px-4 py-3">
              {/* The ::after overlay makes the whole row clickable through one real link. */}
              <Link to={`/complaints/${c.id}`} className="link block text-ink after:absolute after:inset-0">{c.title}</Link>
              <span className="text-xs text-muted">{c.trackingId} · {people ? c.student.name : formatDate(c.createdAt)}</span>
            </td>
            <td className="px-4 py-3">{showDepartment ? c.department.name : c.category}{showDepartment && <span className="block text-xs text-muted">{c.category}</span>}</td>
            <td className="px-4 py-3"><PriorityBadge priority={c.priority} /></td>
            <td className="px-4 py-3"><StatusBadge status={c.status} /></td>
            <td className="px-4 py-3"><SlaBadge state={c.slaState} dueAt={c.dueAt} /></td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

function Cards({ items, people, showDepartment }: RowsProps) {
  return (
    <ul className="divide-y md:hidden">
      {items.map((c) => (
        <li key={c.id}>
          <Link to={`/complaints/${c.id}`} className="row-hover block p-4 focus-visible:-outline-offset-2">
            <span className="block font-semibold">{c.title}</span>
            <span className="mt-0.5 mb-3 block text-sm text-muted">
              {c.trackingId} · {people ? c.student.name : formatDate(c.createdAt)}
              <span className="block">{showDepartment ? c.department.name : c.category}</span>
            </span>
            <span className="flex flex-wrap gap-1.5">
              <StatusBadge status={c.status} />
              <PriorityBadge priority={c.priority} />
              <SlaBadge state={c.slaState} dueAt={c.dueAt} />
            </span>
          </Link>
        </li>
      ))}
    </ul>
  );
}
