// Sending email. The app's own emails go through Resend, or through an ordinary mailbox (SMTP_*, e.g. cPanel).
// Pro: name@tsbcard.ng through Resend. Premium with a connected mailbox: their own mail server (found by mailbox.ts).
import nodemailer from 'nodemailer';
import { env, decrypt, HttpError } from './lib.js';
import { gmailSend } from './google.js';
import { brandHtml, type Brand } from './brand.js';

export type Mail = {
  from?: string; // "Name <addr>"
  to: string;
  replyTo?: string;
  subject: string;
  text: string;
  brand?: Brand; // adds the TSB design; leave out for a person's own letters
  ics?: string;
};

/** via google: sent through their Gmail. Otherwise no host: the address was confirmed with a code, so mail goes through TSB with replies to the address. */
export type Mailbox = { address: string; host: string; port: number; user: string; pass_enc: string; name?: string; via?: 'google'; token_enc?: string };

/** Can the app send its own emails? */
export const mailReady = () => !!(env.resendKey || (env.smtp.host && env.smtp.user && env.smtp.pass));

export async function send(m: Mail, mailbox?: Mailbox | null) {
  const html = m.brand ? brandHtml(m.brand) : undefined;
  if (mailbox?.via === 'google') {
    const { message } = await nodemailer.createTransport({ streamTransport: true, buffer: true, newline: 'windows' }).sendMail({
      from: m.from || mailbox.address, to: m.to, replyTo: m.replyTo, subject: m.subject, text: m.text, html,
      icalEvent: m.ics ? { method: 'REQUEST', content: m.ics } : undefined,
    });
    return gmailSend(mailbox.token_enc || '', message as Buffer);
  }
  if (mailbox?.host) {
    const t = nodemailer.createTransport({
      host: mailbox.host, port: mailbox.port || 465, secure: (mailbox.port || 465) === 465, requireTLS: (mailbox.port || 465) !== 465,
      auth: { user: mailbox.user, pass: decrypt(mailbox.pass_enc) },
    });
    await t.sendMail({
      from: m.from || mailbox.address, to: m.to, replyTo: m.replyTo, subject: m.subject, text: m.text, html,
      icalEvent: m.ics ? { method: 'REQUEST', content: m.ics } : undefined,
    }).catch((e) => {
      console.error('mailbox', e);
      throw new HttpError(502, e?.code === 'EAUTH' ? 'Your email didn’t let us in. If its password changed, connect it again in Me → Email.' : 'The email could not be sent. Please try again.');
    });
    return;
  }
  if (!env.resendKey && mailReady()) {
    // The mailbox must be the sender, or its server refuses the email. Keep only the display name.
    const name = (m.from || env.mailFrom).replace(/<[^>]*>/, '').replace(/"/g, '').trim() || 'TSB Card';
    const t = nodemailer.createTransport({
      host: env.smtp.host, port: env.smtp.port, secure: env.smtp.port === 465, requireTLS: env.smtp.port !== 465,
      auth: { user: env.smtp.user, pass: env.smtp.pass },
      connectionTimeout: 8000, greetingTimeout: 8000, socketTimeout: 15000,
    });
    try {
      await t.sendMail({
        from: { name, address: env.smtp.user }, to: m.to, replyTo: m.replyTo, subject: m.subject, text: m.text, html,
        icalEvent: m.ics ? { method: 'REQUEST', content: m.ics } : undefined,
      });
    } catch (e) {
      console.error('smtp', e);
      throw new HttpError(502, 'The email could not be sent. Please try again.');
    }
    return;
  }
  if (!env.resendKey) throw new HttpError(503, 'Email is not switched on yet.');
  const r = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: { Authorization: `Bearer ${env.resendKey}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      from: m.from || env.mailFrom, to: [m.to], reply_to: m.replyTo, subject: m.subject, text: m.text, html,
      attachments: m.ics ? [{ filename: 'invite.ics', content: Buffer.from(m.ics).toString('base64'), content_type: 'text/calendar' }] : undefined,
    }),
  });
  if (!r.ok) {
    console.error('resend', r.status, await r.text());
    throw new HttpError(502, 'The email could not be sent. Please try again.');
  }
}

/** A calendar invite both sides can add with one tap. */
export function ics(o: { id: string; start: Date; minutes: number; title: string; description: string; organizer: string; attendee: string; url?: string }) {
  const f = (d: Date) => d.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '');
  const end = new Date(o.start.getTime() + o.minutes * 60000);
  const line = (s: string) => s.replace(/([,;\\])/g, '\\$1').replace(/\n/g, '\\n');
  return [
    'BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//TSB Card//EN', 'METHOD:REQUEST', 'BEGIN:VEVENT',
    `UID:${o.id}@tsbcard.ng`, `DTSTAMP:${f(new Date())}`, `DTSTART:${f(o.start)}`, `DTEND:${f(end)}`,
    `SUMMARY:${line(o.title)}`, `DESCRIPTION:${line(o.description)}`, o.url ? `LOCATION:${line(o.url)}` : '',
    `ORGANIZER:mailto:${o.organizer}`, `ATTENDEE;RSVP=TRUE:mailto:${o.attendee}`,
    'END:VEVENT', 'END:VCALENDAR',
  ].filter(Boolean).join('\r\n');
}
