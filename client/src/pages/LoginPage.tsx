import { useState, type FormEvent } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { api } from '../api';
import { PasswordInput } from '../components/PasswordInput';
import { Button, Field, FormError } from '../components/ui';
import { useAuth } from '../context/AuthContext';
import { useTitle } from '../hooks';

export default function LoginPage() {
  useTitle('Log in');
  const { signIn } = useAuth();
  const { state } = useLocation();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      signIn(await api.login(email, password)); // GuestOnly then redirects
    } catch (err) {
      setError((err as Error).message);
      setBusy(false);
    }
  };

  return (
    <div className="card mx-auto max-w-md p-6 sm:p-8">
      <h1 className="text-2xl font-bold">Log in</h1>
      <p className="mt-1 mb-6 text-muted">For students, department officers and administrators.</p>
      <form onSubmit={submit} className="space-y-4">
        <FormError message={error} />
        <Field label="Email">{(p) => <input {...p} type="email" required autoComplete="email" className="field" value={email} onChange={(e) => setEmail(e.target.value)} />}</Field>
        <Field label="Password">{(p) => <PasswordInput {...p} required autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} />}</Field>
        <Button type="submit" busy={busy} className="w-full">Log in</Button>
      </form>
      <p className="mt-6 text-center text-sm text-muted">New student? <Link to="/register" state={state} className="link">Create an account</Link></p>
    </div>
  );
}
