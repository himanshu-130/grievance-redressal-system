import { Bell, CheckCheck } from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { api } from '../api';
import { useToast } from '../context/ToastContext';
import { timeAgo } from '../format';
import type { AppNotification } from '../types';

const POLL_MS = 30_000;

export function NotificationBell() {
  const [items, setItems] = useState<AppNotification[]>([]);
  const [unread, setUnread] = useState(0);
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const toast = useToast();

  const refresh = useCallback(async () => {
    try {
      const data = await api.notifications();
      setItems(data.items);
      setUnread(data.unread);
    } catch {
      // Background refresh: keep the last known list and try again on the next tick.
    }
  }, []);

  useEffect(() => {
    void refresh();
    const timer = setInterval(() => document.visibilityState === 'visible' && void refresh(), POLL_MS);
    return () => clearInterval(timer);
  }, [refresh, pathname]);

  useEffect(() => {
    if (!open) return;
    const onPointer = (e: PointerEvent) => !root.current?.contains(e.target as Node) && setOpen(false);
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setOpen(false);
        button.current?.focus();
      }
    };
    document.addEventListener('pointerdown', onPointer);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('pointerdown', onPointer);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  const run = async (action: Promise<void>) => {
    try {
      await action;
      await refresh();
    } catch (err) {
      toast.error((err as Error).message);
    }
  };

  const openItem = (n: AppNotification) => {
    setOpen(false);
    if (!n.read) void run(api.markRead(n.id));
    if (n.complaintId) navigate(`/complaints/${n.complaintId}`);
  };

  return (
    <div ref={root} className="relative">
      <button
        ref={button}
        type="button"
        className="icon-btn relative"
        aria-expanded={open}
        aria-label={`Notifications, ${unread} unread`}
        onClick={() => {
          setOpen(!open);
          if (!open) void refresh();
        }}
      >
        <Bell className="size-5" />
        {unread > 0 && (
          <span className="brand-mark absolute -top-1.5 -right-1.5 grid h-5 min-w-5 place-items-center rounded-full px-1 text-xs font-bold">{unread > 99 ? '99+' : unread}</span>
        )}
      </button>
      {open && (
        <section aria-label="Notifications" className="animate-rise absolute -right-12 z-40 mt-2 w-[min(23rem,calc(100vw-2rem))] overflow-hidden rounded-2xl border bg-solid shadow-2xl">
          <div className="flex min-h-14 items-center justify-between gap-2 border-b px-4">
            <h2 className="font-semibold">Notifications</h2>
            {unread > 0 && (
              <button type="button" className="btn btn-secondary btn-sm" onClick={() => void run(api.markAllRead())}><CheckCheck aria-hidden className="size-4" /> Mark all read</button>
            )}
          </div>
          {items.length === 0 ? (
            <p className="px-4 py-10 text-center text-sm text-muted">Updates about your complaints will show up here.</p>
          ) : (
            <ul className="max-h-96 divide-y overflow-y-auto">
              {items.map((n) => (
                <li key={n.id}>
                  <button type="button" onClick={() => openItem(n)} className="row-hover flex w-full gap-3 px-4 py-3 text-left text-sm focus-visible:-outline-offset-2">
                    <span aria-hidden className={`mt-1.5 size-2 shrink-0 rounded-full ${n.read ? 'bg-transparent' : 'bg-accent'}`} />
                    <span className="min-w-0">
                      <span className={`block break-words ${n.read ? 'text-muted' : 'font-semibold'}`}>
                        {!n.read && <span className="sr-only">Unread: </span>}{n.message}
                      </span>
                      <span className="text-xs text-muted">{timeAgo(n.createdAt)}</span>
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </section>
      )}
    </div>
  );
}
