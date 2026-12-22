import { Search } from 'lucide-react';
import { Link, Outlet } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { Brand } from './Brand';
import { ThemeToggle } from './ui';

export function PublicLayout() {
  const { user } = useAuth();
  return (
    <div className="flex min-h-dvh flex-col">
      <header className="sticky top-0 z-30 border-b bg-bg/85 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-2 px-4 sm:px-6">
          <div className="max-[430px]:[&_a>span:last-child]:sr-only"><Brand /></div>
          <nav aria-label="Main" className="flex items-center gap-2">
            <Link to="/track" className="nav-link hover:transform-none" aria-label="Track a complaint">
              <Search aria-hidden className="size-4" /> Track
            </Link>
            {user ? (
              <Link to="/dashboard" className="btn btn-primary btn-sm">Dashboard</Link>
            ) : (
              <>
                <Link to="/login" className="btn btn-secondary btn-sm">Log in</Link>
                <Link to="/register" className="btn btn-primary btn-sm max-sm:hidden">Register</Link>
              </>
            )}
            <ThemeToggle />
          </nav>
        </div>
      </header>
      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-10 sm:px-6">
        <Outlet />
      </main>
      <footer className="border-t">
        <div className="mx-auto flex max-w-6xl flex-wrap justify-between gap-x-6 gap-y-2 px-4 py-6 text-sm text-muted sm:px-6">
          <p>Grievance Desk. Every complaint gets an owner and a deadline.</p>
          <Link to="/track" className="link">Track a complaint</Link>
        </div>
      </footer>
    </div>
  );
}
