import type { Profile, Task } from './types';

const TZ = 'Africa/Lagos';

export const naira = (n: number) => '₦' + Math.round(n).toLocaleString('en-NG');
export const initials = (name: string) => name.split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]!.toUpperCase()).join('') || '·';
/** Confirmed with a code only: their emails go out through TSB, with replies to their address. */
export const viaTsb = (me: Profile) => !!me.mailbox && !me.mailbox.host && !me.mailbox.via;
export const firstName = (name: string) => name.split(' ')[0] || name;

export function ago(iso: string) {
  const s = (Date.now() - new Date(iso).getTime()) / 1000;
  if (s < 60) return 'now';
  if (s < 3600) return `${Math.floor(s / 60)}m`;
  if (s < 86400) return `${Math.floor(s / 3600)}h`;
  if (s < 86400 * 7) return new Intl.DateTimeFormat('en-GB', { timeZone: TZ, weekday: 'short' }).format(new Date(iso));
  return dayMonth(iso);
}
export const dayMonth = (iso: string) => new Intl.DateTimeFormat('en-GB', { timeZone: TZ, day: 'numeric', month: 'short' }).format(new Date(iso));
export const time = (iso: string) => new Intl.DateTimeFormat('en-GB', { timeZone: TZ, hour: '2-digit', minute: '2-digit' }).format(new Date(iso));
export const weekday = (iso: string) => new Intl.DateTimeFormat('en-GB', { timeZone: TZ, weekday: 'short' }).format(new Date(iso));
export const longDate = (d = new Date()) => new Intl.DateTimeFormat('en-GB', { timeZone: TZ, weekday: 'long', day: 'numeric', month: 'long' }).format(d);
export const lagosToday = () => new Intl.DateTimeFormat('en-CA', { timeZone: TZ }).format(new Date());
export const lagosHour = () => Number(new Intl.DateTimeFormat('en-GB', { timeZone: TZ, hour: 'numeric', hour12: false }).format(new Date()));
export const greeting = () => { const h = lagosHour(); return h < 12 ? 'Morning' : h < 17 ? 'Afternoon' : 'Evening'; };
export const plural = (n: number, one: string, many = one + 's') => `${n} ${n === 1 ? one : many}`;
export const ordinal = (n: number) => n + (['th', 'st', 'nd', 'rd'][(n % 100 > 10 && n % 100 < 14) ? 0 : n % 10] || 'th');

export const addDays = (iso: string, n: number) => new Date(Date.parse(iso + 'T12:00:00Z') + n * 864e5).toISOString().slice(0, 10);
const dow = (iso: string) => new Date(iso + 'T12:00:00Z').getUTCDay();
/** Does a task show on this day? One-off on its date; repeating from its date on. */
export const onDay = (t: Task, d: string) =>
  t.due === d || (!!t.repeat && d > t.due && (t.repeat === 'daily' || (t.repeat === 'weekdays' && dow(d) % 6 !== 0) || (t.repeat === 'weekly' && dow(d) === dow(t.due))));
