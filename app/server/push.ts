// Web push (VAPID). Text names the person and the action, never more; private reminders say only "You have a reminder."
import webpush from 'web-push';
import { db, env } from './lib.js';

const lagosHour = () => Number(new Intl.DateTimeFormat('en-GB', { timeZone: 'Africa/Lagos', hour: 'numeric', hour12: false }).format(new Date()));

export async function pushTo(owner: string, kind: string, text: string, link = '') {
  if (!env.vapidPublic || !env.vapidPrivate) return;
  const { data: me } = await db().from('profiles').select('notify').eq('id', owner).single();
  const n = (me?.notify || {}) as { quiet?: boolean; emails?: boolean; meetings?: boolean; visits?: string; briefing?: boolean };
  if (n.quiet && (lagosHour() >= 22 || lagosHour() < 7)) return;
  if ((kind === 'email' && n.emails === false) || (kind === 'booking' && n.meetings === false) || (kind === 'visits' && n.visits === 'off') || (kind === 'briefing' && n.briefing === false)) return;
  const { data: subs } = await db().from('push_subs').select('endpoint, keys').eq('owner', owner);
  if (!subs?.length) return;
  webpush.setVapidDetails(`mailto:hello@${env.mailDomain}`, env.vapidPublic, env.vapidPrivate);
  const body = JSON.stringify({ title: 'TSB App', body: kind === 'private' ? 'You have a reminder.' : text, link, tag: kind });
  await Promise.all(subs.map((s) => webpush.sendNotification({ endpoint: s.endpoint, keys: s.keys }, body).catch(async (e) => {
    if (e.statusCode === 404 || e.statusCode === 410) await db().from('push_subs').delete().eq('endpoint', s.endpoint);
  })));
}
