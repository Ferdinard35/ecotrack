import nodemailer from 'nodemailer';
import { env, isProduction, mailEnabled } from './env';

export interface Mail {
  to: string;
  subject: string;
  text: string;
  html: string;
}

const transport = mailEnabled
  ? nodemailer.createTransport({
      host: env.SMTP_HOST,
      port: env.SMTP_PORT,
      secure: env.SMTP_PORT === 465,
      auth: { user: env.SMTP_USER, pass: env.SMTP_PASS },
    })
  : null;

// with no SMTP set up (local dev, tests) mail lands here instead of being sent
export const outbox: Mail[] = [];

export async function sendMail(mail: Mail) {
  if (transport) {
    await transport.sendMail({ from: env.MAIL_FROM ?? env.SMTP_USER, ...mail });
    return;
  }
  if (isProduction) throw new Error('SMTP is not configured');
  outbox.push(mail);
  if (env.NODE_ENV === 'development') console.log(`[mail not sent, no SMTP] to ${mail.to}: ${mail.subject}\n${mail.text}`);
}
