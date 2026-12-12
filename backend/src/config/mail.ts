import nodemailer from 'nodemailer';
import { env, isProduction, smtpEnabled } from './env';

export interface Mail {
  to: string;
  subject: string;
  text: string;
  html: string;
}

const transport = smtpEnabled
  ? nodemailer.createTransport({
      host: env.SMTP_HOST,
      port: env.SMTP_PORT,
      secure: env.SMTP_PORT === 465,
      auth: { user: env.SMTP_USER, pass: env.SMTP_PASS },
    })
  : null;

// no mail service (local, tests): mail goes here instead
export const outbox: Mail[] = [];

// "EcoTrack <me@gmail.com>" -> { name: 'EcoTrack', email: 'me@gmail.com' }
function sender() {
  const from = env.MAIL_FROM ?? env.SMTP_USER ?? '';
  const match = from.match(/^\s*(.*?)\s*<([^>]+)>\s*$/);
  return match ? { name: match[1] || 'EcoTrack', email: match[2] } : { name: 'EcoTrack', email: from.trim() };
}

async function sendWithBrevo(mail: Mail) {
  const res = await fetch('https://api.brevo.com/v3/smtp/email', {
    method: 'POST',
    headers: { 'api-key': env.BREVO_API_KEY!, 'content-type': 'application/json', accept: 'application/json' },
    body: JSON.stringify({
      sender: sender(),
      to: [{ email: mail.to }],
      subject: mail.subject,
      textContent: mail.text,
      htmlContent: mail.html,
    }),
    signal: AbortSignal.timeout(15_000),
  });
  if (!res.ok) {
    // Brevo's error says what's wrong (bad key, sender not confirmed) without echoing the key
    const detail = await res.text().catch(() => '');
    throw new Error(`Brevo refused the email (${res.status}): ${detail.slice(0, 300)}`);
  }
}

export async function sendMail(mail: Mail) {
  if (env.BREVO_API_KEY) return sendWithBrevo(mail);
  if (transport) {
    await transport.sendMail({ from: env.MAIL_FROM ?? env.SMTP_USER, ...mail });
    return;
  }
  if (isProduction) throw new Error('No mail service is configured (BREVO_API_KEY or SMTP_*)');
  outbox.push(mail);
  if (env.NODE_ENV === 'development') console.log(`[mail not sent, no mail service] to ${mail.to}: ${mail.subject}\n${mail.text}`);
}
