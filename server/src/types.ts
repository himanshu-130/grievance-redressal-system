export const ROLES = ['student', 'staff', 'admin'] as const;
export const CATEGORIES = ['Academics', 'Hostel', 'Infrastructure', 'IT Services', 'Examination', 'Other'] as const;
export const PRIORITIES = ['Low', 'Medium', 'High'] as const;
export const STATUSES = ['Pending', 'In Progress', 'Resolved', 'Rejected', 'Withdrawn'] as const;

export type Role = (typeof ROLES)[number];
export type Category = (typeof CATEGORIES)[number];
export type Priority = (typeof PRIORITIES)[number];
export type Status = (typeof STATUSES)[number];

export const SLA_DAYS: Record<Priority, number> = { High: 2, Medium: 5, Low: 10 };

export const CATEGORY_DEPARTMENT: Record<Category, string> = {
  Academics: 'Academic Affairs',
  Hostel: 'Hostel Office',
  Infrastructure: 'Estate & Maintenance',
  'IT Services': 'IT Cell',
  Examination: 'Examination Cell',
  Other: 'Student Welfare',
};

/** Allowed status changes for staff and admin. Withdrawal is a separate, student-only action. */
export const TRANSITIONS: Record<Status, Status[]> = {
  Pending: ['In Progress', 'Rejected'],
  'In Progress': ['Resolved', 'Rejected'],
  Resolved: [],
  Rejected: [],
  Withdrawn: [],
};

export interface UserRow {
  id: number;
  name: string;
  email: string;
  password_hash: string;
  role: Role;
  department_id: number | null;
  active: number;
  token_version: number;
  created_at: string;
  department_name: string | null;
}

export interface ComplaintRow {
  id: number;
  tracking_id: string;
  student_id: number;
  category: Category;
  priority: Priority;
  title: string;
  description: string;
  status: Status;
  department_id: number;
  attachment_name: string | null;
  attachment_file: string | null;
  attachment_type: string | null;
  attachment_size: number | null;
  due_at: string;
  created_at: string;
  updated_at: string;
  closed_at: string | null;
  rating: number | null;
  feedback: string | null;
  // Joined columns
  department_name: string;
  student_name: string;
  student_email: string;
}

declare global {
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace Express {
    interface Request {
      user?: UserRow;
    }
  }
}
