// Sending email. Pro: name@tsbcard.ng through Resend. Premium with a connected mailbox: their own SMTP.
import nodemailer from 'nodemailer';
import { env, decrypt, HttpError } from './lib.js';

export type Mail = {
  from?: string; // "Name <addr>"
  to: string;
  replyTo?: string;
  subject: string;
  text: string;
  ics?: string;
};

export type Mailbox = { address: string; host: string; port: number; user: string; pass_enc: string; name?: string };

export async function send(m: Mail, mailbox?: Mailbox | null) {
  if (mailbox?.host) {
    const t = nodemailer.createTransport({
      host: mailbox.host, port: mailbox.port || 465, secure: (mailbox.port || 465) === 465,
      auth: { user: mailbox.user, pass: decrypt(mailbox.pass_enc) },
    });
    await t.sendMail({
      from: m.from || mailbox.address, to: m.to, replyTo: m.replyTo, subject: m.subject, text: m.text,
      icalEvent: m.ics ? { method: 'REQUEST', content: m.ics } : undefined,
    });
    return;
  }
  if (!env.resendKey) throw new HttpError(503, 'Email is not switched on yet (RESEND_API_KEY).');
  const r = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: { Authorization: `Bearer ${env.resendKey}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      from: m.from || env.mailFrom, to: [m.to], reply_to: m.replyTo, subject: m.subject, text: m.text,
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
