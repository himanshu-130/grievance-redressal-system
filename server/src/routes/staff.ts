import { Router } from 'express';
import { currentUser, requireAuth, requireRole } from '../middleware/auth.js';
import { changeStatus, getComplaint, idParam, listComplaints, listSchema, statsFor, statusSchema, toDetail } from '../services/complaints.js';

export const staffRouter = Router();
staffRouter.use(requireAuth, requireRole('staff'));

staffRouter.get('/stats', (req, res) => {
  res.json({ stats: statsFor(currentUser(req)) });
});

staffRouter.get('/complaints', (req, res) => {
  res.json(listComplaints(currentUser(req), listSchema.parse(req.query)));
});

staffRouter.get('/complaints/:id', (req, res) => {
  const user = currentUser(req);
  res.json({ complaint: toDetail(user, getComplaint(user, idParam(req.params.id))) });
});

staffRouter.patch('/complaints/:id/status', (req, res) => {
  const user = currentUser(req);
  const id = idParam(req.params.id);
  changeStatus(user, id, statusSchema.parse(req.body));
  res.json({ complaint: toDetail(user, getComplaint(user, id)) });
});
