import { useState, type FormEvent } from 'react';
import { api } from '../api';
import { PasswordInput } from '../components/PasswordInput';
import { Button, Field, FormError, PageHeader } from '../components/ui';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { formatDate } from '../format';
import { useTitle } from '../hooks';

const ROLE_LABEL = { student: 'Student', staff: 'Department officer', admin: 'Administrator' };
const EMPTY = { current: '', next: '', confirm: '' };

export default function ProfilePage() {
  useTitle('Profile');
  const { user: maybeUser, signIn } = useAuth();
  const user = maybeUser!;
  const toast = useToast();
  const [form, setForm] = useState(EMPTY);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const mismatch = form.confirm !== '' && form.confirm !== form.next;
  const set = (key: keyof typeof EMPTY) => (e: { target: { value: string } }) => setForm({ ...form, [key]: e.target.value });

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (form.next !== form.confirm) return;
    setBusy(true);
    setError(null);
    try {
      const { token } = await api.changePassword(form.current, form.next);
      signIn({ token, user });
      setForm(EMPTY);
      toast.success('Password changed. Other devices have been signed out.');
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const details = [
    ['Name', user.name],
    ['Email', user.email],
    ['Role', ROLE_LABEL[user.role]],
    ...(user.department ? [['Department', user.department.name]] : []),
    ['Member since', formatDate(user.createdAt)],
  ];

  return (
    <>
      <PageHeader title="Profile" />
      <div className="grid items-start gap-6 lg:grid-cols-2">
        <section className="card p-6" aria-label="Account details">
          <h2 className="mb-5 text-lg font-semibold">Account details</h2>
          <dl className="space-y-4">
            {details.map(([label, value]) => <div key={label}><dt className="text-sm text-muted">{label}</dt><dd className="font-semibold break-words">{value}</dd></div>)}
          </dl>
        </section>
        <form onSubmit={submit} className="card space-y-4 p-6">
          <h2 className="text-lg font-semibold">Change password</h2>
          <FormError message={error} />
          <Field label="Current password">{(p) => <PasswordInput {...p} required autoComplete="current-password" value={form.current} onChange={set('current')} />}</Field>
          <Field label="New password" hint="At least 8 characters, with a letter and a number.">{(p) => <PasswordInput {...p} required minLength={8} autoComplete="new-password" value={form.next} onChange={set('next')} />}</Field>
          <Field label="Confirm new password" error={mismatch ? 'The passwords do not match.' : undefined}>{(p) => <PasswordInput {...p} required autoComplete="new-password" value={form.confirm} onChange={set('confirm')} />}</Field>
          <Button type="submit" busy={busy} disabled={mismatch}>Change password</Button>
        </form>
      </div>
    </>
  );
}
