import { ChartColumn, CirclePlus, LayoutDashboard, LogOut, Menu, Search, UserRound, UsersRound, X, type LucideIcon } from 'lucide-react';
import { useEffect, useRef } from 'react';
import { NavLink, Outlet, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import type { Role } from '../types';
import { Brand } from './Brand';
import { NotificationBell } from './NotificationBell';
import { ThemeToggle } from './ui';

type NavItem = { to: string; label: string; icon: LucideIcon; roles?: Role[] };
const NAV: NavItem[] = [
  { to: '/dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { to: '/complaints/new', label: 'New complaint', icon: CirclePlus, roles: ['student'] },
  { to: '/admin/analytics', label: 'Analytics', icon: ChartColumn, roles: ['admin'] },
  { to: '/admin/users', label: 'Users', icon: UsersRound, roles: ['admin'] },
  { to: '/track', label: 'Track by ID', icon: Search, roles: ['student'] },
  { to: '/profile', label: 'Profile', icon: UserRound },
];
const ROLE_LABEL: Record<Role, string> = { student: 'Student', staff: 'Department officer', admin: 'Administrator' };

function SidebarContent() {
  const { user, signOut } = useAuth();
  if (!user) return null;
  return (
    <>
      <nav aria-label="Main" className="flex-1 space-y-1 overflow-y-auto">
        {NAV.filter((item) => !item.roles || item.roles.includes(user.role)).map(({ to, label, icon: Icon }) => (
          <NavLink key={to} to={to} className="nav-link"><Icon aria-hidden className="size-5" />{label}</NavLink>
        ))}
      </nav>
      <div className="border-t pt-4">
        <p className="truncate px-3 font-semibold">{user.name}</p>
        <p className="mb-2 truncate px-3 text-sm text-muted">{user.department?.name ?? ROLE_LABEL[user.role]}</p>
        <button type="button" className="nav-link w-full" onClick={signOut}><LogOut aria-hidden className="size-5" /> Log out</button>
      </div>
    </>
  );
}

export function AppLayout() {
  const drawer = useRef<HTMLDialogElement>(null);
  const { pathname } = useLocation();
  useEffect(() => {
    drawer.current?.close();
  }, [pathname]);

  return (
    <div className="lg:grid lg:grid-cols-[16rem_minmax(0,1fr)]">
      <a href="#content" className="btn btn-primary fixed top-2 left-2 z-50 -translate-y-20 focus:translate-y-0">Skip to content</a>
      <aside className="sticky top-0 hidden h-dvh flex-col gap-6 border-r bg-surface p-4 backdrop-blur-md lg:flex">
        <div className="px-1 pt-1"><Brand to="/dashboard" /></div>
        <SidebarContent />
      </aside>

      <dialog
        ref={drawer}
        aria-label="Menu"
        onClick={(e) => e.target === e.currentTarget && e.currentTarget.close()}
        className="m-0 h-dvh max-h-none w-72 max-w-[85vw] border-r bg-solid p-0 text-ink"
      >
        <div className="flex h-full flex-col gap-6 p-4">
          <div className="flex items-center justify-between">
            <Brand to="/dashboard" />
            <button type="button" className="icon-btn" aria-label="Close menu" onClick={() => drawer.current?.close()}><X className="size-5" /></button>
          </div>
          <SidebarContent />
        </div>
      </dialog>

      <div className="min-w-0">
        <header className="sticky top-0 z-30 flex h-16 items-center gap-2 border-b bg-bg/85 px-4 backdrop-blur-md sm:px-6">
          <button type="button" className="icon-btn lg:hidden" aria-label="Open menu" onClick={() => drawer.current?.showModal()}><Menu className="size-5" /></button>
          <div className="ml-1 lg:hidden"><Brand to="/dashboard" /></div>
          <div className="ml-auto flex items-center gap-2">
            <NotificationBell />
            <ThemeToggle />
          </div>
        </header>
        <main id="content" tabIndex={-1} className="mx-auto max-w-7xl px-4 py-8 outline-none sm:px-6">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
