import fs from 'node:fs';
import { Router } from 'express';
import { currentUser, requireAuth, requireRole } from '../middleware/auth.js';
import { HttpError } from '../middleware/errors.js';
import { complaintLimiter } from '../middleware/rateLimit.js';
import { attachmentPath, removeAttachment, storeAttachment, uploadAttachment } from '../middleware/upload.js';
import {
  addComment, commentSchema, createComplaint, createSchema, getComplaint, idParam, listComplaints, listSchema,
  rateComplaint, ratingSchema, statsFor, toDetail, withdrawComplaint,
} from '../services/complaints.js';

export const complaintsRouter = Router();
complaintsRouter.use(requireAuth);

const studentOnly = requireRole('student');

complaintsRouter.post('/', studentOnly, complaintLimiter, uploadAttachment, async (req, res) => {
  const user = currentUser(req);
  const input = createSchema.parse(req.body);
  const attachment = await storeAttachment(req.file);
  let id: number;
  try {
    id = createComplaint(user, input, attachment);
  } catch (err) {
    await removeAttachment(attachment?.file ?? null);
    throw err;
  }
  res.status(201).json({ complaint: toDetail(user, getComplaint(user, id)) });
});

complaintsRouter.get('/mine', studentOnly, (req, res) => {
  res.json(listComplaints(currentUser(req), listSchema.parse(req.query)));
});

complaintsRouter.get('/mine/stats', studentOnly, (req, res) => {
  res.json({ stats: statsFor(currentUser(req)) });
});

// Shared by all roles; getComplaint applies the role's visibility scope.
complaintsRouter.get('/:id', (req, res) => {
  const user = currentUser(req);
  res.json({ complaint: toDetail(user, getComplaint(user, idParam(req.params.id))) });
});

complaintsRouter.post('/:id/withdraw', studentOnly, (req, res) => {
  const user = currentUser(req);
  const id = idParam(req.params.id);
  withdrawComplaint(user, id);
  res.json({ complaint: toDetail(user, getComplaint(user, id)) });
});

complaintsRouter.post('/:id/rate', studentOnly, (req, res) => {
  const user = currentUser(req);
  const id = idParam(req.params.id);
  rateComplaint(user, id, ratingSchema.parse(req.body));
  res.json({ complaint: toDetail(user, getComplaint(user, id)) });
});

complaintsRouter.post('/:id/comments', (req, res) => {
  const user = currentUser(req);
  const id = idParam(req.params.id);
  addComment(user, id, commentSchema.parse(req.body).body);
  res.status(201).json({ complaint: toDetail(user, getComplaint(user, id)) });
});

complaintsRouter.get('/:id/attachment', (req, res) => {
  const complaint = getComplaint(currentUser(req), idParam(req.params.id));
  if (!complaint.attachment_file) throw new HttpError(404, 'This complaint has no attachment.');
  const file = attachmentPath(complaint.attachment_file);
  if (!fs.existsSync(file)) throw new HttpError(404, 'The attachment file is no longer available.');
  res.type(complaint.attachment_type!);
  res.attachment(complaint.attachment_name!);
  fs.createReadStream(file)
    .on('error', () => res.destroy())
    .pipe(res);
});
