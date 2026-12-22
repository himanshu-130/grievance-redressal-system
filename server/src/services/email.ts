import nodemailer from 'nodemailer';
import { config } from '../config.js';

const transport = config.smtp
  ? nodemailer.createTransport({
      host: config.smtp.host,
      port: config.smtp.port,
      secure: config.smtp.port === 465,
      auth: config.smtp.user ? { user: config.smtp.user, pass: config.smtp.pass } : undefined,
    })
  : null;

/** Sends when SMTP is configured, otherwise logs. Never throws: email must not break a request. */
export async function sendEmail(to: string, subject: string, text: string): Promise<void> {
  if (!transport || !config.smtp) {
    console.log(`[email] SMTP not configured, nothing sent. Would notify ${to}: ${subject}`);
    return;
  }
  try {
    await transport.sendMail({ from: config.smtp.from, to, subject, text });
    console.log(`[email] Sent to ${to}: ${subject}`);
  } catch (err) {
    console.error(`[email] Failed for ${to}: ${(err as Error).message}`);
  }
}
