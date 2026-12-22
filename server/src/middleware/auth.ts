import type { Request, RequestHandler } from 'express';
import jwt from 'jsonwebtoken';
import { config } from '../config.js';
import { db } from '../db/index.js';
import type { Role, UserRow } from '../types.js';
import { HttpError } from './errors.js';

const USER_SELECT = `SELECT u.*, d.name AS department_name
  FROM users u LEFT JOIN departments d ON d.id = u.department_id`;

export const findUserById = (id: number) => db.prepare(`${USER_SELECT} WHERE u.id = ?`).get(id) as UserRow | undefined;
export const findUserByEmail = (email: string) =>
  db.prepare(`${USER_SELECT} WHERE u.email = ?`).get(email) as UserRow | undefined;

export function signToken(user: UserRow): string {
  return jwt.sign({ v: user.token_version }, config.jwtSecret, { subject: String(user.id), expiresIn: '7d', algorithm: 'HS256' });
}

/** The user is re-read on each request, so deactivation, department and password changes apply at once. */
export const requireAuth: RequestHandler = (req, _res, next) => {
  const [scheme, token] = (req.headers.authorization ?? '').split(' ');
  if (scheme !== 'Bearer' || !token) throw new HttpError(401, 'Please log in to continue.');
  let payload: jwt.JwtPayload;
  try {
    payload = jwt.verify(token, config.jwtSecret, { algorithms: ['HS256'] }) as jwt.JwtPayload;
  } catch {
    throw new HttpError(401, 'Your session has expired. Please log in again.');
  }
  const user = findUserById(Number(payload.sub));
  if (!user || !user.active || user.token_version !== payload.v) {
    throw new HttpError(401, 'Your session is no longer valid. Please log in again.');
  }
  req.user = user;
  next();
};

export const requireRole =
  (...roles: Role[]): RequestHandler =>
  (req, _res, next) => {
    if (!roles.includes(currentUser(req).role)) throw new HttpError(403, 'You do not have permission to do that.');
    next();
  };

export function currentUser(req: Request): UserRow {
  if (!req.user) throw new HttpError(401, 'Please log in to continue.');
  return req.user;
}
