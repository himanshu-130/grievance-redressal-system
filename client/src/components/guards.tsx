import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import type { Role } from '../types';
import { ErrorState, FullPageLoader } from './ui';

export function RequireAuth() {
  const { user, status, retry } = useAuth();
  const location = useLocation();
  if (status === 'loading') return <FullPageLoader />;
  if (status === 'offline') {
    return <div className="grid min-h-dvh place-items-center"><ErrorState message="We could not reach the server to restore your session." onRetry={retry} /></div>;
  }
  if (!user) return <Navigate to="/login" replace state={{ from: location.pathname }} />;
  return <Outlet />;
}

export function RequireRole({ role }: { role: Role }) {
  return useAuth().user?.role === role ? <Outlet /> : <Navigate to="/dashboard" replace />;
}

export function GuestOnly() {
  const { user, status } = useAuth();
  const from = (useLocation().state as { from?: string } | null)?.from;
  if (status === 'loading') return <FullPageLoader />;
  return user ? <Navigate to={from ?? '/dashboard'} replace /> : <Outlet />;
}
