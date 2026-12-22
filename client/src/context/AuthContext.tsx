import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { api } from '../api';
import { ApiError, setSessionExpiredHandler, tokenStore } from '../api/client';
import type { User } from '../types';
import { useToast } from './ToastContext';

interface AuthValue {
  user: User | null;
  /** "offline": a saved session exists, but the server could not be reached to confirm it. */
  status: 'loading' | 'ready' | 'offline';
  signIn: (session: { token: string; user: User }) => void;
  signOut: () => void;
  retry: () => void;
}

const AuthContext = createContext<AuthValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const toast = useToast();
  const [user, setUser] = useState<User | null>(null);
  const [status, setStatus] = useState<AuthValue['status']>(() => (tokenStore.get() ? 'loading' : 'ready'));

  const signOut = useCallback(() => {
    tokenStore.clear();
    setUser(null);
    setStatus('ready');
  }, []);

  const restore = useCallback(async () => {
    if (!tokenStore.get()) return;
    setStatus('loading');
    try {
      setUser((await api.me()).user);
      setStatus('ready');
    } catch (err) {
      // A 401 is handled by the session-expired handler; anything else keeps the token for a retry.
      if (!(err instanceof ApiError && err.status === 401)) setStatus('offline');
    }
  }, []);

  useEffect(() => {
    setSessionExpiredHandler(() => {
      signOut();
      toast.error('Your session has ended. Please log in again.');
    });
    void restore();
  }, [restore, signOut, toast]);

  const value = useMemo<AuthValue>(
    () => ({
      user,
      status,
      signIn: (session) => {
        tokenStore.set(session.token);
        setUser(session.user);
        setStatus('ready');
      },
      signOut,
      retry: () => void restore(),
    }),
    [user, status, signOut, restore],
  );
  return <AuthContext value={value}>{children}</AuthContext>;
}

export function useAuth(): AuthValue {
  const value = useContext(AuthContext);
  if (!value) throw new Error('useAuth must be used inside AuthProvider');
  return value;
}
