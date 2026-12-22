import { Router } from 'express';
import { db } from '../db/index.js';
import { currentUser, requireAuth } from '../middleware/auth.js';
import { HttpError } from '../middleware/errors.js';
import { idParam } from '../services/complaints.js';

export const notificationsRouter = Router();
notificationsRouter.use(requireAuth);

notificationsRouter.get('/', (req, res) => {
  const userId = currentUser(req).id;
  const rows = db
    .prepare(
      `SELECT id, complaint_id AS complaintId, type, message, read, created_at AS createdAt
       FROM notifications WHERE user_id = ? ORDER BY created_at DESC, id DESC LIMIT 30`,
    )
    .all(userId) as { read: number }[];
  const { unread } = db.prepare('SELECT COUNT(*) AS unread FROM notifications WHERE user_id = ? AND read = 0').get(userId) as { unread: number };
  res.json({ items: rows.map((n) => ({ ...n, read: !!n.read })), unread });
});

notificationsRouter.post('/read-all', (req, res) => {
  db.prepare('UPDATE notifications SET read = 1 WHERE user_id = ?').run(currentUser(req).id);
  res.status(204).end();
});

notificationsRouter.post('/:id/read', (req, res) => {
  const result = db
    .prepare('UPDATE notifications SET read = 1 WHERE id = ? AND user_id = ?')
    .run(idParam(req.params.id), currentUser(req).id);
  if (!result.changes) throw new HttpError(404, 'Notification not found.');
  res.status(204).end();
});
