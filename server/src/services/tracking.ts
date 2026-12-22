import crypto from 'node:crypto';
import { db } from '../db/index.js';

// No 0/O or 1/I, so IDs can be read aloud and typed without mistakes.
const ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

/** Returns an unused tracking ID in the form GRV-YYYY-XXXXXX. */
export function newTrackingId(date = new Date()): string {
  const taken = db.prepare('SELECT 1 FROM complaints WHERE tracking_id = ?');
  for (;;) {
    const code = Array.from({ length: 6 }, () => ALPHABET[crypto.randomInt(ALPHABET.length)]).join('');
    const id = `GRV-${date.getUTCFullYear()}-${code}`;
    if (!taken.get(id)) return id;
  }
}
