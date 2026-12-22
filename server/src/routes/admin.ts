import { Router } from 'express';
import { z } from 'zod';
import { db } from '../db/index.js';
import { currentUser, findUserById, requireAuth, requireRole } from '../middleware/auth.js';
import { HttpError } from '../middleware/errors.js';
import { removeAttachment } from '../middleware/upload.js';
import { getAnalytics } from '../services/analytics.js';
import {
  allComplaints, changeStatus, getComplaint, idParam, listComplaints, listSchema, reassignComplaint, reassignSchema,
  statsFor, statusSchema, toDetail,
} from '../services/complaints.js';
import { complaintsToCsv } from '../services/csv.js';
import type { UserRow } from '../types.js';
import { publicUser } from './auth.js';

export const adminRouter = Router();
adminRouter.use(requireAuth, requireRole('admin'));

adminRouter.get('/stats', (req, res) => {
  res.json({ stats: statsFor(currentUser(req)) });
});

adminRouter.get('/analytics', (_req, res) => {
  res.json(getAnalytics());
});

adminRouter.get('/departments', (_req, res) => {
  res.json({ departments: db.prepare('SELECT id, name FROM departments ORDER BY name').all() });
});

adminRouter.get('/complaints', (req, res) => {
  res.json(listComplaints(currentUser(req), listSchema.parse(req.query)));
});

adminRouter.get('/complaints/export', (req, res) => {
  const rows = allComplaints(currentUser(req), listSchema.parse(req.query));
  res.type('text/csv').attachment(`complaints-${new Date().toISOString().slice(0, 10)}.csv`).send(complaintsToCsv(rows));
});

adminRouter.patch('/complaints/:id/status', (req, res) => {
  const user = currentUser(req);
  const id = idParam(req.params.id);
  changeStatus(user, id, statusSchema.parse(req.body));
  res.json({ complaint: toDetail(user, getComplaint(user, id)) });
});

adminRouter.patch('/complaints/:id/department', (req, res) => {
  const user = currentUser(req);
  const id = idParam(req.params.id);
  reassignComplaint(user, id, reassignSchema.parse(req.body).departmentId);
  res.json({ complaint: toDetail(user, getComplaint(user, id)) });
});

adminRouter.delete('/complaints/:id', async (req, res) => {
  const complaint = getComplaint(currentUser(req), idParam(req.params.id));
  db.prepare('DELETE FROM complaints WHERE id = ?').run(complaint.id); // comments, activity and notifications cascade
  await removeAttachment(complaint.attachment_file);
  res.status(204).end();
});

adminRouter.get('/users', (_req, res) => {
  const users = db
    .prepare(
      `SELECT u.*, d.name AS department_name FROM users u LEFT JOIN departments d ON d.id = u.department_id
       ORDER BY CASE u.role WHEN 'admin' THEN 0 WHEN 'staff' THEN 1 ELSE 2 END, u.name`,
    )
    .all() as UserRow[];
  res.json({ users: users.map(publicUser) });
});

const userUpdateSchema = z
  .object({
    active: z.boolean({ error: 'Active must be true or false.' }).optional(),
    departmentId: z.number({ error: 'Choose a valid department.' }).int().positive().optional(),
  })
  .refine((v) => v.active !== undefined || v.departmentId !== undefined, { error: 'Nothing to update.' });

adminRouter.patch('/users/:id', (req, res) => {
  const input = userUpdateSchema.parse(req.body);
  const target = findUserById(idParam(req.params.id));
  if (!target) throw new HttpError(404, 'User not found.');
  if (input.active === false && target.id === currentUser(req).id) {
    throw new HttpError(400, 'You cannot deactivate your own account.');
  }
  if (input.departmentId !== undefined) {
    if (target.role !== 'staff') throw new HttpError(400, 'Only staff members belong to a department.');
    if (!db.prepare('SELECT 1 FROM departments WHERE id = ?').get(input.departmentId)) {
      throw new HttpError(400, 'Choose a valid department.');
    }
  }
  db.prepare('UPDATE users SET active = ?, department_id = ? WHERE id = ?').run(
    input.active === undefined ? target.active : Number(input.active),
    input.departmentId ?? target.department_id,
    target.id,
  );
  res.json({ user: publicUser(findUserById(target.id)!) });
});
