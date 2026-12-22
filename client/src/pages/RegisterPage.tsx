import { useState, type FormEvent } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { api } from '../api';
import { PasswordInput } from '../components/PasswordInput';
import { Button, Field, FormError } from '../components/ui';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { useTitle } from '../hooks';

export default function RegisterPage() {
  useTitle('Register');
  const { signIn } = useAuth();
  const toast = useToast();
  const { state } = useLocation();
  const [form, setForm] = useState({ name: '', email: '', password: '', confirm: '' });
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const mismatch = form.confirm !== '' && form.confirm !== form.password;
  const set = (key: keyof typeof form) => (e: { target: { value: string } }) => setForm({ ...form, [key]: e.target.value });

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (form.password !== form.confirm) return;
    setBusy(true);
    setError(null);
    try {
      const session = await api.register(form.name, form.email, form.password);
      toast.success(`Welcome, ${session.user.name}`);
      signIn(session);
    } catch (err) {
      setError((err as Error).message);
      setBusy(false);
    }
  };

  return (
    <div className="card mx-auto max-w-md p-6 sm:p-8">
      <h1 className="text-2xl font-bold">Create a student account</h1>
      <p className="mt-1 mb-6 text-muted">Staff accounts are set up by the administrator.</p>
      <form onSubmit={submit} className="space-y-4">
        <FormError message={error} />
        <Field label="Full name">{(p) => <input {...p} required minLength={2} maxLength={80} autoComplete="name" className="field" value={form.name} onChange={set('name')} />}</Field>
        <Field label="Email" hint="You will need this email to track complaints without logging in.">{(p) => <input {...p} type="email" required autoComplete="email" className="field" value={form.email} onChange={set('email')} />}</Field>
        <Field label="Password" hint="At least 8 characters, with a letter and a number.">{(p) => <PasswordInput {...p} required minLength={8} autoComplete="new-password" value={form.password} onChange={set('password')} />}</Field>
        <Field label="Confirm password" error={mismatch ? 'The passwords do not match.' : undefined}>{(p) => <PasswordInput {...p} required autoComplete="new-password" value={form.confirm} onChange={set('confirm')} />}</Field>
        <Button type="submit" busy={busy} disabled={mismatch} className="w-full">Create account</Button>
      </form>
      <p className="mt-6 text-center text-sm text-muted">Already registered? <Link to="/login" state={state} className="link">Log in</Link></p>
    </div>
  );
}
