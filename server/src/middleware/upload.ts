import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import multer from 'multer';
import { config } from '../config.js';
import { HttpError } from './errors.js';

const MAX_BYTES = 5 * 1024 * 1024;

// Held in memory (5 MB cap) so nothing reaches disk until content and form fields are validated.
export const uploadAttachment = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: MAX_BYTES, files: 1, fields: 10 },
}).single('attachment');

/** Detects the type from the leading bytes; the client-supplied MIME type is never trusted. */
function detectType(data: Buffer): { mime: string; ext: string } | null {
  const ascii = (start: number, end: number) => data.toString('latin1', start, end);
  if (ascii(0, 5) === '%PDF-') return { mime: 'application/pdf', ext: '.pdf' };
  if (data.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return { mime: 'image/png', ext: '.png' };
  if (data[0] === 0xff && data[1] === 0xd8 && data[2] === 0xff) return { mime: 'image/jpeg', ext: '.jpg' };
  if (ascii(0, 6) === 'GIF87a' || ascii(0, 6) === 'GIF89a') return { mime: 'image/gif', ext: '.gif' };
  if (ascii(0, 4) === 'RIFF' && ascii(8, 12) === 'WEBP') return { mime: 'image/webp', ext: '.webp' };
  return null;
}

/** Keeps a readable base name and forces the extension to match the detected type. */
function sanitizeFilename(original: string, ext: string): string {
  const decoded = Buffer.from(original, 'latin1').toString('utf8'); // multer decodes names as latin1
  const base = path
    .parse(decoded.replace(/\\/g, '/'))
    .name.normalize('NFKC')
    .replace(/[^\p{L}\p{N} ._-]/gu, '_')
    .replace(/^[. ]+/, '')
    .slice(0, 80)
    .trim();
  return `${base || 'attachment'}${ext}`;
}

export interface StoredAttachment {
  name: string;
  file: string;
  type: string;
  size: number;
}

export function checkAttachment(file: Express.Multer.File | undefined) {
  if (!file) return null;
  const type = detectType(file.buffer);
  if (!type) throw new HttpError(415, 'Attachment must be an image (PNG, JPG, GIF, WebP) or a PDF.');
  return type;
}

export async function storeAttachment(file: Express.Multer.File | undefined): Promise<StoredAttachment | null> {
  const type = checkAttachment(file);
  if (!file || !type) return null;
  const stored = `${crypto.randomUUID()}${type.ext}`;
  await fs.writeFile(attachmentPath(stored), file.buffer, { flag: 'wx' });
  return { name: sanitizeFilename(file.originalname, type.ext), file: stored, type: type.mime, size: file.size };
}

export const attachmentPath = (file: string) => path.join(config.uploadDir, path.basename(file));

export async function removeAttachment(file: string | null): Promise<void> {
  if (file) await fs.rm(attachmentPath(file), { force: true });
}
