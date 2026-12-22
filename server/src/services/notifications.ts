import { config } from '../config.js';
import { db } from '../db/index.js';
import { sendEmail } from './email.js';

export type NotificationType = 'status' | 'comment' | 'assignment' | 'rating';
type Recipient = { id: number; email: string };

export const departmentStaff = (departmentId: number) =>
  db.prepare("SELECT id, email FROM users WHERE role = 'staff' AND active = 1 AND department_id = ?").all(departmentId) as Recipient[];

export const admins = () => db.prepare("SELECT id, email FROM users WHERE role = 'admin' AND active = 1").all() as Recipient[];

export const userRecipient = (id: number) =>
  db.prepare('SELECT id, email FROM users WHERE id = ? AND active = 1').all(id) as Recipient[];

/** Creates in-app notifications for everyone except the person who acted, and emails them if SMTP is set. */
export function notify(
  recipients: Recipient[],
  actorId: number,
  complaint: { id: number; tracking_id: string },
  type: NotificationType,
  message: string,
): void {
  const insert = db.prepare('INSERT INTO notifications (user_id, complaint_id, type, message, created_at) VALUES (?, ?, ?, ?, ?)');
  const now = new Date().toISOString();
  const unique = new Map(recipients.map((r) => [r.id, r]));
  unique.delete(actorId);
  const link = config.clientUrls[0] ? `\n\nView it here: ${config.clientUrls[0]}/complaints/${complaint.id}` : '';
  for (const recipient of unique.values()) {
    insert.run(recipient.id, complaint.id, type, message, now);
    void sendEmail(recipient.email, `[${complaint.tracking_id}] Grievance update`, `${message}${link}`);
  }
}
