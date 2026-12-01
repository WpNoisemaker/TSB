// A therapist's own area of the app. Only accounts with a row in `therapists` (added by TSB in
// Admin → Therapy) get here. They see their sessions and clients' first names, set their weekly
// times, add bank details, and ask for a withdrawal that TSB approves in Admin.
import type { User } from '@supabase/supabase-js';
import { db, env, HttpError, clean, notify } from './lib.js';
import { send } from './mail.js';

const ended = (s: { starts_at: string; minutes: number }) => Date.parse(s.starts_at) + s.minutes * 60000 < Date.now();

async function money(id: string) {
  const [sessions, fees, payouts] = await Promise.all([
    db().from('therapy_sessions').select('id, starts_at, minutes, status').eq('therapist', id).eq('status', 'booked').lte('starts_at', new Date().toISOString()).limit(5000),
    db().from('therapy_fees').select('session_id, amount').eq('therapist', id).limit(5000),
    db().from('therapist_payouts').select('id, amount, status, note, created_at, decided_at').eq('therapist', id).order('created_at', { ascending: false }).limit(50),
  ]);
  const fee = new Map((fees.data || []).map((f) => [f.session_id, f.amount as number]));
  const done = (sessions.data || []).filter(ended);
  const earned = done.reduce((s, x) => s + (fee.get(x.id) || 0), 0);
  const list = payouts.data || [];
  const paid = list.filter((p) => p.status === 'paid').reduce((s, p) => s + p.amount, 0);
  const pending = list.filter((p) => p.status === 'requested').reduce((s, p) => s + p.amount, 0);
  return { earned, paid, pending, available: Math.max(0, earned - paid - pending), sessionsDone: done.length, payouts: list };
}

export async function therapistAction(u: User, b: Record<string, unknown>) {
  const { data: t } = await db().from('therapists').select('id, name, credentials, bio, slots, active').eq('id', u.id).maybeSingle();
  if (!t) throw new HttpError(403, 'This isn’t a therapist account.');

  switch (b.a) {
    case 'th-home': {
      const [{ data: pay }, { data: rows }, m] = await Promise.all([
        db().from('therapist_pay').select('rate, bank_name, account_number, account_name').eq('id', u.id).maybeSingle(),
        db().from('therapy_sessions').select('id, client, starts_at, minutes, status').eq('therapist', u.id)
          .gte('starts_at', new Date(Date.now() - 60 * 864e5).toISOString()).order('starts_at').limit(300),
        money(u.id),
      ]);
      const ids = [...new Set((rows || []).map((s) => s.client))];
      const { data: names } = ids.length ? await db().from('profiles').select('id, name').in('id', ids) : { data: [] };
      // First name only: enough to greet a client, no more.
      const nameOf = Object.fromEntries((names || []).map((n) => [n.id, String(n.name || '').split(' ')[0] || 'Client']));
      return {
        me: t,
        pay: pay || { rate: 0, bank_name: '', account_number: '', account_name: '' },
        sessions: (rows || []).map((s) => ({ ...s, client_name: nameOf[s.client] || 'Client' })),
        ...m,
      };
    }

    case 'th-slots': {
      const slots = Array.isArray(b.slots) ? (b.slots as { day: number; start: string }[])
        .filter((s) => Number(s.day) >= 1 && Number(s.day) <= 7 && /^\d\d:\d\d$/.test(String(s.start)))
        .map((s) => ({ day: Number(s.day), start: String(s.start) })).slice(0, 40) : [];
      const { error } = await db().from('therapists').update({ slots }).eq('id', u.id);
      if (error) throw new HttpError(400, error.message);
      return { slots };
    }

    case 'th-bank': {
      const row = { id: u.id, bank_name: clean(b.bank_name, 80), account_number: clean(b.account_number, 20).replace(/\D/g, ''), account_name: clean(b.account_name, 120) };
      if (!row.bank_name || row.account_number.length !== 10 || !row.account_name) throw new HttpError(400, 'Add your bank, 10-digit account number and account name.');
      const { error } = await db().from('therapist_pay').upsert(row);
      if (error) throw new HttpError(400, error.message);
      return { ok: true };
    }

    case 'th-withdraw': {
      const amount = Math.round(Number(b.amount) || 0);
      const { data: pay } = await db().from('therapist_pay').select('bank_name, account_number, account_name').eq('id', u.id).maybeSingle();
      if (!pay?.account_number) throw new HttpError(400, 'Add your bank details first.');
      const m = await money(u.id);
      if (m.pending) throw new HttpError(400, 'You already have a withdrawal waiting. TSB will pay it soon.');
      if (amount < 1000) throw new HttpError(400, 'The smallest withdrawal is ₦1,000.');
      if (amount > m.available) throw new HttpError(400, `You can withdraw up to ₦${m.available.toLocaleString('en-NG')}.`);
      const { error } = await db().from('therapist_payouts').insert({ therapist: u.id, amount, bank: pay });
      if (error) throw new HttpError(400, /unique|duplicate/i.test(error.message) ? 'You already have a withdrawal waiting.' : error.message);
      await db().from('admin_log').insert({ actor: (u.email || '').toLowerCase(), action: 'therapist.withdraw', target: u.id, detail: { amount } });
      if (env.ownerEmail) {
        await send({ to: env.ownerEmail, subject: `Withdrawal request: ₦${amount.toLocaleString('en-NG')} from ${t.name}`, text: `${t.name} asked to withdraw ₦${amount.toLocaleString('en-NG')}.\n\nPay it to ${pay.account_name}, ${pay.bank_name} ${pay.account_number}, then mark it paid in ${env.appUrl}/admin/therapy.` }).catch((e) => console.error('payout mail', e));
      }
      return { ok: true };
    }

    case 'th-cancel': {
      const { data: s } = await db().from('therapy_sessions').select('id, client, starts_at, status').eq('id', String(b.id)).eq('therapist', u.id).maybeSingle();
      if (!s || s.status !== 'booked') throw new HttpError(404, 'Session not found.');
      if (Date.parse(s.starts_at) < Date.now()) throw new HttpError(400, 'This session has already started.');
      await db().from('therapy_sessions').update({ status: 'cancelled' }).eq('id', s.id);
      const when = new Date(s.starts_at).toLocaleString('en-GB', { timeZone: 'Africa/Lagos', weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
      await notify(s.client, 'therapy', `${t.name} had to cancel your session on ${when}. The time is back in your monthly hours, so you can book another.`, '/private').catch(() => {});
      return { ok: true };
    }
  }
  throw new HttpError(400, 'Unknown action');
}
