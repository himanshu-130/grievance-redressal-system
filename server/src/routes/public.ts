import { Router } from 'express';
import { z } from 'zod';
import { db } from '../db/index.js';
import { HttpError } from '../middleware/errors.js';
import { trackLimiter } from '../middleware/rateLimit.js';
import { slaState } from '../services/complaints.js';
import type { ComplaintRow } from '../types.js';

export const publicRouter = Router();

publicRouter.get('/stats', (_req, res) => {
  const stats = db
    .prepare(
      `SELECT COUNT(*) AS total,
        COUNT(*) FILTER (WHERE status = 'Resolved') AS resolved,
        COUNT(*) FILTER (WHERE status IN ('Pending','In Progress')) AS open,
        ROUND(AVG(rating), 1) AS averageRating,
        ROUND(AVG(CASE WHEN status = 'Resolved' THEN julianday(closed_at) - julianday(created_at) END), 1) AS averageResolutionDays
       FROM complaints`,
    )
    .get();
  res.json({ stats });
});

const trackSchema = z.object({
  trackingId: z.string({ error: 'Tracking ID is required.' }).trim().toUpperCase().min(1, 'Tracking ID is required.').max(40),
  email: z.string({ error: 'Email is required.' }).trim().min(1, 'Email is required.').max(254),
});

// POST keeps the email address out of URLs, browser history and access logs.
publicRouter.post('/track', trackLimiter, (req, res) => {
  const input = trackSchema.parse(req.body);
  const c = db
    .prepare(
      `SELECT c.*, d.name AS department_name FROM complaints c
       JOIN users u ON u.id = c.student_id JOIN departments d ON d.id = c.department_id
       WHERE c.tracking_id = ? AND u.email = ?`,
    )
    .get(input.trackingId, input.email) as ComplaintRow | undefined;
  if (!c) throw new HttpError(404, 'No complaint matches that tracking ID and email.');
  // Private comments, ratings and staff names are left out.
  const timeline = db
    .prepare(
      `SELECT id, type, message, remark, created_at AS createdAt FROM activities
       WHERE complaint_id = ? AND type IN ('created','assigned','status') ORDER BY created_at, id`,
    )
    .all(c.id);
  res.json({
    complaint: {
      trackingId: c.tracking_id,
      title: c.title,
      category: c.category,
      priority: c.priority,
      status: c.status,
      department: c.department_name,
      slaState: slaState(c),
      createdAt: c.created_at,
      updatedAt: c.updated_at,
      dueAt: c.due_at,
      closedAt: c.closed_at,
      timeline,
    },
  });
});
