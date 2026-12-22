import type { ErrorRequestHandler, RequestHandler } from 'express';
import multer from 'multer';
import { ZodError } from 'zod';

export class HttpError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message);
  }
}

export const notFoundHandler: RequestHandler = (_req, res) => {
  res.status(404).json({ error: 'Endpoint not found.' });
};

/** Every failure leaves the API as { error: string }. */
export const errorHandler: ErrorRequestHandler = (err, _req, res, _next) => {
  if (res.headersSent) {
    res.destroy();
    return;
  }
  if (err instanceof HttpError) {
    res.status(err.status).json({ error: err.message });
  } else if (err instanceof ZodError) {
    res.status(400).json({ error: err.issues[0]?.message ?? 'Invalid input.' });
  } else if (err instanceof multer.MulterError) {
    const tooLarge = err.code === 'LIMIT_FILE_SIZE';
    res.status(tooLarge ? 413 : 400).json({ error: tooLarge ? 'Attachment must be 5 MB or smaller.' : 'Invalid file upload.' });
  } else if (typeof err?.status === 'number' && err.status >= 400 && err.status < 500) {
    // Raised by Express itself, e.g. malformed JSON or an oversized body.
    res.status(err.status).json({ error: err.status === 413 ? 'Request body is too large.' : 'Malformed request.' });
  } else {
    console.error('[error]', err);
    res.status(500).json({ error: 'Something went wrong. Please try again.' });
  }
};
