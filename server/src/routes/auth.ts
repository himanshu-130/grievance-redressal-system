import bcrypt from 'bcryptjs';
import { Router } from 'express';
import { z } from 'zod';
import { db } from '../db/index.js';
import { currentUser, findUserByEmail, findUserById, requireAuth, signToken } from '../middleware/auth.js';
import { HttpError } from '../middleware/errors.js';
import { authLimiter } from '../middleware/rateLimit.js';
import type { UserRow } from '../types.js';

const email = z.string({ error: 'Email is required.' }).trim().toLowerCase().max(254).pipe(z.email('Enter a valid email address.'));
const newPassword = z
  .string({ error: 'Password is required.' })
  .min(8, 'Password must be at least 8 characters.')
  .refine((v) => Buffer.byteLength(v) <= 72, 'Password is too long.') // bcrypt ignores bytes past 72
  .refine((v) => /[A-Za-z]/.test(v) && /\d/.test(v), 'Password must include a letter and a number.');

const registerSchema = z.object({
  name: z.string({ error: 'Name is required.' }).trim().min(2, 'Name must be at least 2 characters.').max(80, 'Name must be 80 characters or fewer.'),
  email,
  password: newPassword,
});
const loginSchema = z.object({ email, password: z.string({ error: 'Password is required.' }).min(1, 'Password is required.').max(200) });
const changePasswordSchema = z.object({
  currentPassword: z.string({ error: 'Current password is required.' }).min(1, 'Current password is required.').max(200),
  newPassword,
});

export const publicUser = (u: UserRow) => ({
  id: u.id,
  name: u.name,
  email: u.email,
  role: u.role,
  department: u.department_id ? { id: u.department_id, name: u.department_name } : null,
  active: !!u.active,
  createdAt: u.created_at,
});

// Compared against when the email is unknown, so response time does not reveal which accounts exist.
const DUMMY_HASH = bcrypt.hashSync('no-such-account', 10);

export const authRouter = Router();

authRouter.post('/register', authLimiter, async (req, res) => {
  const input = registerSchema.parse(req.body);
  const hash = await bcrypt.hash(input.password, 10);
  const result = db
    .prepare("INSERT OR IGNORE INTO users (name, email, password_hash, role, created_at) VALUES (?, ?, ?, 'student', ?)")
    .run(input.name, input.email, hash, new Date().toISOString());
  if (!result.changes) throw new HttpError(409, 'An account with this email already exists.');
  const user = findUserById(Number(result.lastInsertRowid))!;
  res.status(201).json({ token: signToken(user), user: publicUser(user) });
});

authRouter.post('/login', authLimiter, async (req, res) => {
  const input = loginSchema.parse(req.body);
  const user = findUserByEmail(input.email);
  const valid = await bcrypt.compare(input.password, user?.password_hash ?? DUMMY_HASH);
  if (!user || !valid) throw new HttpError(401, 'Incorrect email or password.');
  if (!user.active) throw new HttpError(403, 'This account has been deactivated. Contact an administrator.');
  res.json({ token: signToken(user), user: publicUser(user) });
});

authRouter.get('/me', requireAuth, (req, res) => {
  res.json({ user: publicUser(currentUser(req)) });
});

authRouter.post('/change-password', authLimiter, requireAuth, async (req, res) => {
  const user = currentUser(req);
  const input = changePasswordSchema.parse(req.body);
  if (!(await bcrypt.compare(input.currentPassword, user.password_hash))) throw new HttpError(400, 'Current password is incorrect.');
  if (input.currentPassword === input.newPassword) throw new HttpError(400, 'Choose a password you are not already using.');
  const hash = await bcrypt.hash(input.newPassword, 10);
  // Bumping token_version signs out every other session; this one gets a fresh token.
  db.prepare('UPDATE users SET password_hash = ?, token_version = token_version + 1 WHERE id = ?').run(hash, user.id);
  res.json({ token: signToken(findUserById(user.id)!) });
});
