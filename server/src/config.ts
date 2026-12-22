import crypto from 'node:crypto';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

// Resolves to server/ from both src/ (dev) and dist/ (production build).
export const SERVER_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

try {
  process.loadEnvFile(path.join(SERVER_ROOT, '.env'));
} catch {
  // No .env file: rely on real environment variables and the defaults below.
}

const env = process.env;
const isProduction = env.NODE_ENV === 'production';

const PLACEHOLDER_SECRET = 'replace-with-a-long-random-string'; // from .env.example, so publicly known

function resolveJwtSecret(): string {
  if (env.JWT_SECRET && env.JWT_SECRET !== PLACEHOLDER_SECRET) return env.JWT_SECRET;
  if (isProduction) throw new Error('JWT_SECRET must be set to a private value when NODE_ENV=production.');
  console.warn('[config] JWT_SECRET is not set. Using a random secret; sessions end when the server restarts.');
  return crypto.randomBytes(48).toString('hex');
}

export const config = {
  isProduction,
  port: Number(env.PORT) || 5000,
  jwtSecret: resolveJwtSecret(),
  clientUrls: (env.CLIENT_URL ?? '')
    .split(',')
    .map((url) => url.trim().replace(/\/+$/, ''))
    .filter(Boolean),
  dbPath: path.resolve(SERVER_ROOT, env.DB_PATH || 'grievance.db'),
  uploadDir: path.resolve(SERVER_ROOT, env.UPLOAD_DIR || 'uploads'),
  admin: { email: env.ADMIN_EMAIL || 'admin@example.com', password: env.ADMIN_PASSWORD || 'admin123' },
  staff: { email: env.STAFF_EMAIL || 'staff@example.com', password: env.STAFF_PASSWORD || 'staff123' },
  smtp: env.SMTP_HOST
    ? {
        host: env.SMTP_HOST,
        port: Number(env.SMTP_PORT) || 587,
        user: env.SMTP_USER,
        pass: env.SMTP_PASS,
        from: env.SMTP_FROM || env.SMTP_USER || 'no-reply@example.com',
      }
    : null,
};

if (isProduction && (!env.ADMIN_PASSWORD || !env.STAFF_PASSWORD)) {
  console.warn('[config] WARNING: ADMIN_PASSWORD or STAFF_PASSWORD is not set. Publicly documented demo passwords are in use.');
}
