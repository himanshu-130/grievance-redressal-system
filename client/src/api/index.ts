import type {
  Analytics, AppNotification, Complaint, ComplaintPage, Department, PublicStats, Role, Stats, Status, TrackedComplaint, User,
} from '../types';
import { download, request } from './client';

type Session = { token: string; user: User };
type Detail = Promise<{ complaint: Complaint }>;

/** Each role lists and summarises complaints through its own endpoints. */
const LIST_PATH: Record<Role, string> = { student: '/complaints/mine', staff: '/staff/complaints', admin: '/admin/complaints' };
const STATS_PATH: Record<Role, string> = { student: '/complaints/mine/stats', staff: '/staff/stats', admin: '/admin/stats' };

export const api = {
  // Auth
  login: (email: string, password: string) => request<Session>('POST', '/auth/login', { email, password }),
  register: (name: string, email: string, password: string) => request<Session>('POST', '/auth/register', { name, email, password }),
  me: () => request<{ user: User }>('GET', '/auth/me'),
  changePassword: (currentPassword: string, newPassword: string) =>
    request<{ token: string }>('POST', '/auth/change-password', { currentPassword, newPassword }),

  // Public
  publicStats: () => request<{ stats: PublicStats }>('GET', '/public/stats'),
  track: (trackingId: string, email: string) =>
    request<{ complaint: TrackedComplaint }>('POST', '/public/track', { trackingId, email }),

  // Complaints
  complaints: (role: Role, query: string) => request<ComplaintPage>('GET', `${LIST_PATH[role]}?${query}`),
  stats: (role: Role) => request<{ stats: Stats }>('GET', STATS_PATH[role]),
  complaint: (id: string): Detail => request('GET', `/complaints/${id}`),
  createComplaint: (form: FormData): Detail => request('POST', '/complaints', form),
  withdraw: (id: number): Detail => request('POST', `/complaints/${id}/withdraw`),
  rate: (id: number, rating: number, feedback: string): Detail => request('POST', `/complaints/${id}/rate`, { rating, feedback }),
  comment: (id: number, body: string): Detail => request('POST', `/complaints/${id}/comments`, { body }),
  downloadAttachment: (id: number, name: string) => download(`/complaints/${id}/attachment`, name),
  setStatus: (role: 'staff' | 'admin', id: number, status: Status, remark: string): Detail =>
    request('PATCH', `/${role}/complaints/${id}/status`, { status, remark }),

  // Admin
  analytics: () => request<Analytics>('GET', '/admin/analytics'),
  departments: () => request<{ departments: Department[] }>('GET', '/admin/departments'),
  reassign: (id: number, departmentId: number): Detail => request('PATCH', `/admin/complaints/${id}/department`, { departmentId }),
  deleteComplaint: (id: number) => request<void>('DELETE', `/admin/complaints/${id}`),
  exportCsv: (query: string) => download(`/admin/complaints/export?${query}`, `complaints-${new Date().toISOString().slice(0, 10)}.csv`),
  users: () => request<{ users: User[] }>('GET', '/admin/users'),
  updateUser: (id: number, changes: { active?: boolean; departmentId?: number }) =>
    request<{ user: User }>('PATCH', `/admin/users/${id}`, changes),

  // Notifications
  notifications: () => request<{ items: AppNotification[]; unread: number }>('GET', '/notifications'),
  markRead: (id: number) => request<void>('POST', `/notifications/${id}/read`),
  markAllRead: () => request<void>('POST', '/notifications/read-all'),
};
