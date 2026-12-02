// Daily at 06:30 UTC (07:30 in Lagos): yesterday's card-visit digest, bill reminders, the morning briefing,
// and the business line's housekeeping (recordings past 90 days, unfinished transcripts, renewal reminders).
import type { VercelRequest } from '@vercel/node';
import { db, env, handle, HttpError, notify } from '../server/lib.js';
import { expireRecordings, processPending } from '../server/phone.js';

export default handle(async (req: VercelRequest) => {
  if (!env.cronSecret || req.headers.authorization !== `Bearer ${env.cronSecret}`) throw new HttpError(401, 'Not allowed');
  const lagos = (d: Date) => new Intl.DateTimeFormat('en-CA', { timeZone: 'Africa/Lagos' }).format(d);
  const today = lagos(new Date()), yesterday = lagos(new Date(Date.now() - 864e5));
  const { data: people } = await db().from('profiles').select('id, notify');
  const { data: views } = await db().from('page_events').select('owner').eq('type', 'page_view')
    .gte('created_at', `${yesterday}T00:00:00+01:00`).lt('created_at', `${today}T00:00:00+01:00`);
  const counts = new Map<string, number>();
  for (const v of views || []) counts.set(v.owner, (counts.get(v.owner) || 0) + 1);
  const day = Number(today.slice(8)), month = today.slice(0, 7);
  const { data: bills } = await db().from('bills').select('owner, name, due_day, paid_month').in('due_day', [day, day + 1]).neq('paid_month', month);
  let sent = 0;
  for (const p of people || []) {
    const n = counts.get(p.id) || 0;
    // A summary, not one-by-one.
    if (n && p.notify?.visits !== 'off') { await notify(p.id, 'visits', `Your page was opened ${n} time${n === 1 ? '' : 's'} yesterday.`, '/card/insights'); sent++; }
    for (const b of (bills || []).filter((x) => x.owner === p.id)) { await notify(p.id, 'private', `${b.name} is due ${b.due_day === day ? 'today' : 'tomorrow'}.`, '/me/money'); sent++; }
    if (p.notify?.briefing !== false) await notify(p.id, 'briefing', 'Your morning briefing is ready.', '/discover');
  }
  // Business line.
  const expired = await expireRecordings().catch((e) => { console.error('expire', e); return 0; });
  const processed = await processPending(undefined, 10).catch(() => 0);
  const { data: lines } = await db().from('phone_lines').select('owner, number, paid_until').not('owner', 'is', null).not('paid_until', 'is', null).eq('suspended', false);
  for (const l of lines || []) {
    const left = Math.ceil((Date.parse(l.paid_until) - Date.now()) / 864e5);
    if (left === 3) { await notify(l.owner, 'phone', `Your business line ${l.number} is paid for 3 more days. Renew it with coins in Me → Business line.`, '/me/phone'); sent++; }
    if (left === 0) { await notify(l.owner, 'phone', `Your business line ${l.number} has stopped taking calls. Renew it with coins to switch it back on; your number is kept for you.`, '/me/phone'); sent++; }
  }
  return { ok: true, sent, expired, processed };
});
