import { rateLimit } from 'express-rate-limit';

const MINUTE = 60_000;

const limiter = (windowMs: number, limit: number, error: string) =>
  rateLimit({ windowMs, limit, standardHeaders: 'draft-7', legacyHeaders: false, message: { error } });

export const authLimiter = limiter(15 * MINUTE, 40, 'Too many attempts. Please wait a few minutes and try again.');
export const complaintLimiter = limiter(60 * MINUTE, 20, 'Too many complaints submitted. Please try again later.');
export const trackLimiter = limiter(15 * MINUTE, 60, 'Too many tracking requests. Please wait a few minutes and try again.');
