import { CircleCheck, CircleMinus, Search, SearchX } from 'lucide-react';
import { useState } from 'react';
import { api } from '../api';
import { Badge } from '../components/badges';
import { Button, ConfirmModal, EmptyState, ErrorState, PageHeader, Skeleton } from '../components/ui';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { formatDate } from '../format';
import { useLoad, useTitle } from '../hooks';
import type { User } from '../types';

const ROLE_LABEL = { student: 'Student', staff: 'Staff', admin: 'Admin' };

export default function UsersPage() {
  useTitle('Users');
  const me = useAuth().user!;
  const toast = useToast();
  const { data, setData, error, reload } = useLoad(async () => {
    const [users, departments] = await Promise.all([api.users(), api.departments()]);
    return { ...users, ...departments };
  }, 'users');
  const [search, setSearch] = useState('');
  const [role, setRole] = useState('');
  const [busyId, setBusyId] = useState<number | null>(null);
  const [deactivating, setDeactivating] = useState<User | null>(null);

  const update = async (user: User, changes: { active?: boolean; departmentId?: number }, message: string) => {
    setBusyId(user.id);
    try {
      const result = await api.updateUser(user.id, changes);
      setData((old) => old && { ...old, users: old.users.map((u) => (u.id === user.id ? result.user : u)) });
      toast.success(message);
    } catch (err) {
      toast.error((err as Error).message);
    }
    setBusyId(null);
    setDeactivating(null);
  };

  const term = search.trim().toLowerCase();
  const visible = data?.users.filter((u) => (!role || u.role === role) && `${u.name} ${u.email}`.toLowerCase().includes(term)) ?? [];

  return (
    <>
      <PageHeader title="Users" subtitle="Control who can log in and which department staff belong to." />
      <section aria-label="Users" className="card overflow-hidden">
        <div className="flex flex-wrap gap-3 border-b p-4">
          <div className="relative min-w-56 flex-1">
            <Search aria-hidden className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-muted" />
            <input type="search" aria-label="Search users" placeholder="Search name or email" className="field pl-10" value={search} onChange={(e) => setSearch(e.target.value)} />
          </div>
          <div className="w-40">
            <select aria-label="Role" className="field" value={role} onChange={(e) => setRole(e.target.value)}>
              <option value="">All roles</option>
              <option value="student">Students</option>
              <option value="staff">Staff</option>
              <option value="admin">Admins</option>
            </select>
          </div>
        </div>
        {error ? (
          <ErrorState message={error} onRetry={reload} />
        ) : !data ? (
          <Skeleton />
        ) : visible.length === 0 ? (
          <EmptyState icon={SearchX} title="No matching users" text="Try a different name, email or role." />
        ) : (
          <ul className="divide-y">
            {visible.map((u) => (
              <li key={u.id} className="row-hover grid items-center gap-3 p-4 md:grid-cols-[minmax(0,1.4fr)_11rem_minmax(0,1fr)_8rem]">
                <div className="min-w-0">
                  <p className="font-semibold break-words">{u.name}{u.id === me.id && <span className="font-normal text-muted"> (you)</span>}</p>
                  <p className="text-sm break-all text-muted">{u.email}</p>
                </div>
                <div className="flex items-center gap-3 text-sm md:flex-col md:items-start md:gap-1">
                  <Badge tone={u.active ? 'green' : 'gray'} icon={u.active ? CircleCheck : CircleMinus}>{u.active ? 'Active' : 'Deactivated'}</Badge>
                  <span className="text-xs text-muted">{ROLE_LABEL[u.role]} since {formatDate(u.createdAt)}</span>
                </div>
                {u.role === 'staff' ? (
                  <select
                    aria-label={`Department for ${u.name}`}
                    className="field"
                    disabled={busyId === u.id}
                    value={u.department?.id ?? ''}
                    onChange={(e) => void update(u, { departmentId: Number(e.target.value) }, `${u.name} moved to ${e.target.selectedOptions[0].text}`)}
                  >
                    {!u.department && <option value="" disabled>No department</option>}
                    {data.departments.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
                  </select>
                ) : (
                  <span className="hidden md:block" />
                )}
                {u.id !== me.id && (
                  <Button
                    variant="secondary"
                    small
                    busy={busyId === u.id}
                    onClick={() => (u.active ? setDeactivating(u) : void update(u, { active: true }, `${u.name} can log in again`))}
                  >
                    {u.active ? 'Deactivate' : 'Activate'}
                  </Button>
                )}
              </li>
            ))}
          </ul>
        )}
      </section>
      <ConfirmModal
        open={deactivating !== null}
        onClose={() => setDeactivating(null)}
        onConfirm={() => deactivating && void update(deactivating, { active: false }, `${deactivating.name} can no longer log in`)}
        busy={busyId !== null}
        title="Deactivate this account?"
        text={`${deactivating?.name ?? ''} will be signed out and cannot log in until you activate the account again. Their complaints and comments are kept.`}
        action="Deactivate"
      />
    </>
  );
}
