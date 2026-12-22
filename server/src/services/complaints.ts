import { z } from 'zod';
import { db } from '../db/index.js';
import { HttpError } from '../middleware/errors.js';
import {
  CATEGORIES, CATEGORY_DEPARTMENT, PRIORITIES, SLA_DAYS, STATUSES, TRANSITIONS,
  type ComplaintRow, type UserRow,
} from '../types.js';
import { admins, departmentStaff, notify, userRecipient } from './notifications.js';
import { newTrackingId } from './tracking.js';
import type { StoredAttachment } from '../middleware/upload.js';

const DAY = 86_400_000;

const SELECT = `
  SELECT c.*, d.name AS department_name, s.name AS student_name, s.email AS student_email
  FROM complaints c
  JOIN departments d ON d.id = c.department_id
  JOIN users s ON s.id = c.student_id`;

export const OPEN_SQL = "c.status IN ('Pending','In Progress')";

/* ---------- Validation ---------- */

const text = (label: string, min: number, max: number) =>
  z
    .string({ error: `${label} is required.` })
    .trim()
    .min(min, min === 1 ? `${label} is required.` : `${label} must be at least ${min} characters.`)
    .max(max, `${label} must be ${max} characters or fewer.`);

export const createSchema = z.object({
  category: z.enum(CATEGORIES, { error: 'Choose a valid category.' }),
  priority: z.enum(PRIORITIES, { error: 'Choose a valid priority.' }),
  title: text('Title', 5, 120),
  description: text('Description', 20, 4000),
});

export const statusSchema = z
  .object({
    status: z.enum(['In Progress', 'Resolved', 'Rejected'], { error: 'Choose a valid status.' }),
    remark: z.string().trim().max(1000, 'Remark must be 1000 characters or fewer.').optional(),
  })
  .refine((v) => v.status !== 'Rejected' || !!v.remark, { error: 'Add a remark explaining why the complaint is rejected.' });

export const commentSchema = z.object({ body: text('Comment', 1, 2000) });

export const ratingSchema = z.object({
  rating: z.number({ error: 'Choose a rating from 1 to 5.' }).int().min(1, 'Choose a rating from 1 to 5.').max(5, 'Choose a rating from 1 to 5.'),
  feedback: z.string().trim().max(1000, 'Feedback must be 1000 characters or fewer.').optional(),
});

export const reassignSchema = z.object({ departmentId: z.number({ error: 'Choose a department.' }).int().positive() });

export const idParam = (value: unknown): number => {
  const parsed = z.coerce.number().int().positive().safeParse(value);
  if (!parsed.success) throw new HttpError(404, 'Not found.');
  return parsed.data;
};

// Empty query values ("?status=") mean "no filter".
const optional = <T extends z.ZodType>(schema: T) => z.preprocess((v) => (v === '' ? undefined : v), schema.optional());

export const listSchema = z.object({
  search: optional(z.string().trim().max(100, 'Search text is too long.')),
  category: optional(z.enum(CATEGORIES, { error: 'Invalid category filter.' })),
  status: optional(z.enum([...STATUSES, 'Open'], { error: 'Invalid status filter.' })),
  priority: optional(z.enum(PRIORITIES, { error: 'Invalid priority filter.' })),
  department: optional(z.coerce.number({ error: 'Invalid department filter.' }).int().positive()),
  overdue: optional(z.enum(['1'], { error: 'Invalid overdue filter.' })),
  sort: optional(z.enum(['newest', 'oldest', 'due', 'priority', 'updated'], { error: 'Invalid sort option.' })),
  page: optional(z.coerce.number({ error: 'Invalid page.' }).int().min(1, 'Invalid page.')),
  limit: optional(z.coerce.number({ error: 'Invalid limit.' }).int().min(1, 'Invalid limit.').max(50, 'Limit cannot exceed 50.')),
});
export type ListQuery = z.infer<typeof listSchema>;

const PRIORITY_RANK = "CASE c.priority WHEN 'High' THEN 0 WHEN 'Medium' THEN 1 ELSE 2 END";
const SORTS: Record<string, string> = {
  newest: 'c.created_at DESC',
  oldest: 'c.created_at ASC',
  updated: 'c.updated_at DESC',
  // Open complaints first: a due date only matters while there is work left.
  due: `CASE WHEN ${OPEN_SQL} THEN 0 ELSE 1 END, c.due_at ASC`,
  priority: `${PRIORITY_RANK}, c.created_at DESC`,
};

/* ---------- Access scope ---------- */

/** The single source of truth for which complaints a user may see. */
export function scopeFor(user: UserRow): { sql: string; params: Record<string, unknown> } {
  if (user.role === 'admin') return { sql: '1=1', params: {} };
  if (user.role === 'staff') return { sql: 'c.department_id = @scopeId', params: { scopeId: user.department_id ?? -1 } };
  return { sql: 'c.student_id = @scopeId', params: { scopeId: user.id } };
}

/** Inaccessible complaints look the same as missing ones, so IDs cannot be probed. */
export function getComplaint(user: UserRow, id: number): ComplaintRow {
  const scope = scopeFor(user);
  const row = db.prepare(`${SELECT} WHERE c.id = @id AND ${scope.sql}`).get({ ...scope.params, id }) as ComplaintRow | undefined;
  if (!row) throw new HttpError(404, 'Complaint not found.');
  return row;
}

/* ---------- Serialisation ---------- */

export function slaState(c: Pick<ComplaintRow, 'status' | 'due_at' | 'closed_at'>) {
  if (c.status === 'Pending' || c.status === 'In Progress') {
    const left = Date.parse(c.due_at) - Date.now();
    return left < 0 ? 'overdue' : left < DAY ? 'due_soon' : 'on_track';
  }
  if (c.status === 'Resolved') return c.closed_at && c.closed_at > c.due_at ? 'breached' : 'met';
  return 'closed';
}

export function toSummary(c: ComplaintRow) {
  return {
    id: c.id,
    trackingId: c.tracking_id,
    title: c.title,
    category: c.category,
    priority: c.priority,
    status: c.status,
    department: { id: c.department_id, name: c.department_name },
    student: { id: c.student_id, name: c.student_name, email: c.student_email },
    slaState: slaState(c),
    dueAt: c.due_at,
    createdAt: c.created_at,
    updatedAt: c.updated_at,
    closedAt: c.closed_at,
    rating: c.rating,
  };
}

export function toDetail(user: UserRow, c: ComplaintRow) {
  const timeline = db
    .prepare(
      `SELECT a.id, a.type, a.message, a.remark, a.created_at AS createdAt, u.name AS actor, u.role AS actorRole
       FROM activities a LEFT JOIN users u ON u.id = a.actor_id WHERE a.complaint_id = ? ORDER BY a.created_at, a.id`,
    )
    .all(c.id);
  const comments = db
    .prepare(
      `SELECT m.id, m.body, m.created_at AS createdAt, m.user_id AS authorId, u.name AS author, u.role AS authorRole
       FROM comments m JOIN users u ON u.id = m.user_id WHERE m.complaint_id = ? ORDER BY m.created_at, m.id`,
    )
    .all(c.id);
  const isOwner = user.role === 'student';
  const isOpen = c.status === 'Pending' || c.status === 'In Progress';
  return {
    ...toSummary(c),
    description: c.description,
    feedback: c.feedback,
    attachment: c.attachment_file ? { name: c.attachment_name, type: c.attachment_type, size: c.attachment_size } : null,
    timeline,
    comments,
    // The client renders controls from these; the endpoints enforce the same rules.
    actions: {
      withdraw: isOwner && c.status === 'Pending',
      rate: isOwner && c.status === 'Resolved' && c.rating === null,
      comment: c.status !== 'Withdrawn',
      nextStatuses: isOwner ? [] : TRANSITIONS[c.status],
      reassign: user.role === 'admin' && isOpen,
      remove: user.role === 'admin',
    },
  };
}

/* ---------- Queries ---------- */

function buildWhere(user: UserRow, q: ListQuery) {
  const scope = scopeFor(user);
  const where = [scope.sql];
  const params: Record<string, unknown> = { ...scope.params };
  if (q.search) {
    where.push(`(c.title LIKE @search ESCAPE '\\' OR c.tracking_id LIKE @search ESCAPE '\\' OR c.description LIKE @search ESCAPE '\\'
      OR s.name LIKE @search ESCAPE '\\' OR s.email LIKE @search ESCAPE '\\')`);
    params.search = `%${q.search.replace(/[\\%_]/g, '\\$&')}%`;
  }
  if (q.category) { where.push('c.category = @category'); params.category = q.category; }
  if (q.priority) { where.push('c.priority = @priority'); params.priority = q.priority; }
  if (q.department) { where.push('c.department_id = @department'); params.department = q.department; }
  if (q.status === 'Open') where.push(OPEN_SQL);
  else if (q.status) { where.push('c.status = @status'); params.status = q.status; }
  if (q.overdue) { where.push(`${OPEN_SQL} AND c.due_at < @now`); params.now = new Date().toISOString(); }
  return { sql: where.join(' AND '), params, order: `${SORTS[q.sort ?? 'newest']}, c.id DESC` };
}

export function listComplaints(user: UserRow, q: ListQuery) {
  const { sql, params, order } = buildWhere(user, q);
  const limit = q.limit ?? 10;
  const { total } = db
    .prepare(`SELECT COUNT(*) AS total FROM complaints c JOIN users s ON s.id = c.student_id WHERE ${sql}`)
    .get(params) as { total: number };
  const pages = Math.max(1, Math.ceil(total / limit));
  const page = Math.min(q.page ?? 1, pages);
  const rows = db
    .prepare(`${SELECT} WHERE ${sql} ORDER BY ${order} LIMIT @limit OFFSET @offset`)
    .all({ ...params, limit, offset: (page - 1) * limit }) as ComplaintRow[];
  return { items: rows.map(toSummary), total, page, pages };
}

export function allComplaints(user: UserRow, q: ListQuery): ComplaintRow[] {
  const { sql, params, order } = buildWhere(user, q);
  return db.prepare(`${SELECT} WHERE ${sql} ORDER BY ${order}`).all(params) as ComplaintRow[];
}

export function statsFor(user: UserRow) {
  const scope = scopeFor(user);
  return db
    .prepare(
      `SELECT COUNT(*) AS total,
        COUNT(*) FILTER (WHERE c.status = 'Pending') AS pending,
        COUNT(*) FILTER (WHERE c.status = 'In Progress') AS inProgress,
        COUNT(*) FILTER (WHERE c.status = 'Resolved') AS resolved,
        COUNT(*) FILTER (WHERE c.status = 'Rejected') AS rejected,
        COUNT(*) FILTER (WHERE c.status = 'Withdrawn') AS withdrawn,
        COUNT(*) FILTER (WHERE ${OPEN_SQL} AND c.due_at < @now) AS overdue,
        COUNT(*) FILTER (WHERE ${OPEN_SQL} AND c.priority = 'High') AS highPriorityOpen,
        ROUND(AVG(c.rating), 1) AS averageRating,
        ROUND(AVG(CASE WHEN c.status = 'Resolved' THEN julianday(c.closed_at) - julianday(c.created_at) END), 1) AS averageResolutionDays
       FROM complaints c WHERE ${scope.sql}`,
    )
    .get({ ...scope.params, now: new Date().toISOString() }) as Record<string, number | null>;
}

/* ---------- Commands ---------- */

function logActivity(complaintId: number, actorId: number | null, type: string, message: string, remark?: string | null) {
  const now = new Date().toISOString();
  db.prepare('INSERT INTO activities (complaint_id, actor_id, type, message, remark, created_at) VALUES (?, ?, ?, ?, ?, ?)')
    .run(complaintId, actorId, type, message, remark || null, now);
  db.prepare('UPDATE complaints SET updated_at = ? WHERE id = ?').run(now, complaintId);
}

export const createComplaint = db.transaction(
  (user: UserRow, input: z.infer<typeof createSchema>, attachment: StoredAttachment | null): number => {
    const now = new Date();
    const trackingId = newTrackingId(now);
    const departmentName = CATEGORY_DEPARTMENT[input.category];
    const department = db.prepare('SELECT id FROM departments WHERE name = ?').get(departmentName) as { id: number };
    const id = Number(
      db
        .prepare(
          `INSERT INTO complaints (tracking_id, student_id, category, priority, title, description, department_id,
            attachment_name, attachment_file, attachment_type, attachment_size, due_at, created_at, updated_at)
           VALUES (@trackingId, @studentId, @category, @priority, @title, @description, @departmentId,
            @name, @file, @type, @size, @dueAt, @now, @now)`,
        )
        .run({
          ...input,
          trackingId,
          studentId: user.id,
          departmentId: department.id,
          name: attachment?.name ?? null,
          file: attachment?.file ?? null,
          type: attachment?.type ?? null,
          size: attachment?.size ?? null,
          dueAt: new Date(now.getTime() + SLA_DAYS[input.priority] * DAY).toISOString(),
          now: now.toISOString(),
        }).lastInsertRowid,
    );
    logActivity(id, user.id, 'created', 'Complaint submitted');
    logActivity(id, null, 'assigned', `Assigned to ${departmentName}`);
    notify([...departmentStaff(department.id), ...admins()], user.id, { id, tracking_id: trackingId }, 'assignment',
      `New ${input.priority.toLowerCase()}-priority complaint ${trackingId}: ${input.title}`);
    return id;
  },
);

export const changeStatus = db.transaction((user: UserRow, id: number, input: z.infer<typeof statusSchema>) => {
  const complaint = getComplaint(user, id);
  if (!TRANSITIONS[complaint.status].includes(input.status)) {
    throw new HttpError(409, `A complaint cannot move from ${complaint.status} to ${input.status}.`);
  }
  const closedAt = input.status === 'In Progress' ? null : new Date().toISOString();
  db.prepare('UPDATE complaints SET status = ?, closed_at = ? WHERE id = ?').run(input.status, closedAt, id);
  logActivity(id, user.id, 'status', `Status changed from ${complaint.status} to ${input.status}`, input.remark);
  notify(userRecipient(complaint.student_id), user.id, complaint, 'status',
    `${complaint.tracking_id} is now ${input.status}${input.remark ? `: ${input.remark}` : ''}`);
});

export const withdrawComplaint = db.transaction((user: UserRow, id: number) => {
  const complaint = getComplaint(user, id);
  if (complaint.status !== 'Pending') throw new HttpError(409, 'Only pending complaints can be withdrawn.');
  db.prepare("UPDATE complaints SET status = 'Withdrawn', closed_at = ? WHERE id = ?").run(new Date().toISOString(), id);
  logActivity(id, user.id, 'status', 'Status changed from Pending to Withdrawn');
  notify(departmentStaff(complaint.department_id), user.id, complaint, 'status', `${complaint.tracking_id} was withdrawn by the student`);
});

export const rateComplaint = db.transaction((user: UserRow, id: number, input: z.infer<typeof ratingSchema>) => {
  const complaint = getComplaint(user, id);
  if (complaint.status !== 'Resolved') throw new HttpError(409, 'Only resolved complaints can be rated.');
  if (complaint.rating !== null) throw new HttpError(409, 'You have already rated this complaint.');
  db.prepare('UPDATE complaints SET rating = ?, feedback = ? WHERE id = ?').run(input.rating, input.feedback || null, id);
  logActivity(id, user.id, 'rating', `Student rated the resolution ${input.rating}/5`);
  notify(departmentStaff(complaint.department_id), user.id, complaint, 'rating', `${complaint.tracking_id} was rated ${input.rating}/5`);
});

export const addComment = db.transaction((user: UserRow, id: number, body: string) => {
  const complaint = getComplaint(user, id);
  if (complaint.status === 'Withdrawn') throw new HttpError(409, 'Withdrawn complaints are closed to comments.');
  db.prepare('INSERT INTO comments (complaint_id, user_id, body, created_at) VALUES (?, ?, ?, ?)').run(id, user.id, body, new Date().toISOString());
  const label = { student: 'Student', staff: 'Department officer', admin: 'Administrator' }[user.role];
  logActivity(id, user.id, 'comment', `${label} added a comment`);
  const staff = departmentStaff(complaint.department_id);
  const recipients =
    user.role === 'student' ? [...staff, ...admins()]
    : user.role === 'staff' ? userRecipient(complaint.student_id)
    : [...userRecipient(complaint.student_id), ...staff];
  notify(recipients, user.id, complaint, 'comment', `${user.name} commented on ${complaint.tracking_id}`);
});

export const reassignComplaint = db.transaction((user: UserRow, id: number, departmentId: number) => {
  const complaint = getComplaint(user, id);
  if (!TRANSITIONS[complaint.status].length) throw new HttpError(409, 'Closed complaints cannot be reassigned.');
  const department = db.prepare('SELECT id, name FROM departments WHERE id = ?').get(departmentId) as { id: number; name: string } | undefined;
  if (!department) throw new HttpError(400, 'Choose a valid department.');
  if (department.id === complaint.department_id) throw new HttpError(409, `This complaint is already assigned to ${department.name}.`);
  db.prepare('UPDATE complaints SET department_id = ? WHERE id = ?').run(department.id, id);
  logActivity(id, user.id, 'assigned', `Reassigned from ${complaint.department_name} to ${department.name}`);
  notify([...departmentStaff(department.id), ...userRecipient(complaint.student_id)], user.id, complaint, 'assignment',
    `${complaint.tracking_id} was assigned to ${department.name}`);
});
