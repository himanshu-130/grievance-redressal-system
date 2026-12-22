export type Role = 'student' | 'staff' | 'admin';
export const CATEGORIES = ['Academics', 'Hostel', 'Infrastructure', 'IT Services', 'Examination', 'Other'] as const;
export const PRIORITIES = ['Low', 'Medium', 'High'] as const;
export const STATUSES = ['Pending', 'In Progress', 'Resolved', 'Rejected', 'Withdrawn'] as const;
export type Category = (typeof CATEGORIES)[number];
export type Priority = (typeof PRIORITIES)[number];
export type Status = (typeof STATUSES)[number];
export type SlaState = 'on_track' | 'due_soon' | 'overdue' | 'met' | 'breached' | 'closed';

export interface Department {
  id: number;
  name: string;
}

export interface User {
  id: number;
  name: string;
  email: string;
  role: Role;
  department: Department | null;
  active: boolean;
  createdAt: string;
}

export interface TimelineEntry {
  id: number;
  type: 'created' | 'assigned' | 'status' | 'comment' | 'rating';
  message: string;
  remark: string | null;
  createdAt: string;
  actor?: string | null;
  actorRole?: Role | null;
}

export interface ComplaintSummary {
  id: number;
  trackingId: string;
  title: string;
  category: Category;
  priority: Priority;
  status: Status;
  department: Department;
  student: { id: number; name: string; email: string };
  slaState: SlaState;
  dueAt: string;
  createdAt: string;
  updatedAt: string;
  closedAt: string | null;
  rating: number | null;
}

export interface Complaint extends ComplaintSummary {
  description: string;
  feedback: string | null;
  attachment: { name: string; type: string; size: number } | null;
  timeline: TimelineEntry[];
  comments: { id: number; body: string; createdAt: string; authorId: number; author: string; authorRole: Role }[];
  actions: {
    withdraw: boolean;
    rate: boolean;
    comment: boolean;
    nextStatuses: Status[];
    reassign: boolean;
    remove: boolean;
  };
}

export type TrackedComplaint = Omit<ComplaintSummary, 'id' | 'student' | 'department' | 'rating'> & {
  department: string;
  timeline: TimelineEntry[];
};

export interface ComplaintPage {
  items: ComplaintSummary[];
  total: number;
  page: number;
  pages: number;
}

export interface Stats {
  total: number;
  pending: number;
  inProgress: number;
  resolved: number;
  rejected: number;
  withdrawn: number;
  overdue: number;
  highPriorityOpen: number;
  averageRating: number | null;
  averageResolutionDays: number | null;
}

export interface PublicStats {
  total: number;
  resolved: number;
  open: number;
  averageRating: number | null;
  averageResolutionDays: number | null;
}

export interface Count {
  label: string;
  count: number;
}

export interface Analytics {
  byCategory: Count[];
  byStatus: Count[];
  byDepartment: Count[];
  trend: { month: string; submitted: number; resolved: number }[];
}

export interface AppNotification {
  id: number;
  complaintId: number | null;
  type: 'status' | 'comment' | 'assignment' | 'rating';
  message: string;
  read: boolean;
  createdAt: string;
}
