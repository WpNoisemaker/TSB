// The business line's rules, shared by the app and the server: default settings, business hours,
// and Smart Analytics (worked out from the call log). Pure functions, no browser or Node APIs.
import type { Call, Catalog, PhoneMenu, PhonePlan, PhoneSettings } from './types.js';

export const PHONE_DEFAULTS: PhoneSettings = {
  greeting: 'Thank you for calling. Please hold while we connect you.',
  greeting_audio: '',
  hours: { days: [1, 2, 3, 4, 5], start: '09:00', end: '17:00' },
  closed_message: 'We are closed right now. Our hours are Monday to Friday, 9 AM to 5 PM.',
  forward: [], ring: 'order', record: true, voicemail: true, queue: true, hold_music: '',
  menu: { on: false, prompt: '', options: [] },
};
export const phoneSettings = (s: Partial<PhoneSettings> | null | undefined): PhoneSettings => ({
  ...PHONE_DEFAULTS, ...(s || {}), hours: { ...PHONE_DEFAULTS.hours, ...(s?.hours || {}) }, menu: { ...PHONE_DEFAULTS.menu, ...(s?.menu || {}) },
});
/** What callers hear: the member's own words, or "For sales, press 1. For support, press 2." */
export const menuPrompt = (m: PhoneMenu) => m.prompt.trim() || m.options.map((o) => `For ${o.label}, press ${o.key}.`).join(' ');

/** The monthly price. Naira and free days come from the catalog (Settings → TSB Card); coins are that naira at
 *  the best bundle rate, so a member who buys coins pays exactly the price. coin_rules are the fallback. */
export function phonePlan(rules: Record<string, number>, cat?: Catalog | null): PhonePlan {
  const rates = [1, 2, 3, 4, 5, 6].map((i) => [rules[`bundle_${i}_naira`], rules[`bundle_${i}_coins`]]).filter(([n, c]) => n > 0 && c > 0).map(([n, c]) => n / c);
  const best = rates.length ? Math.min(...rates) : 0;
  const naira = cat?.phone?.price && cat.phone.price > 0 ? cat.phone.price : 0;
  const coins = naira && best ? Math.ceil(naira / best) : rules.phone_line_coins ?? 5625;
  return {
    naira: naira || Math.round(coins * (best || 4.44)),
    coins,
    days: rules.phone_line_days ?? 30,
    trial_days: cat?.phone && cat.phone.trial_days >= 0 ? cat.phone.trial_days : rules.phone_line_trial_days ?? 30,
  };
}
export const linePaid = (l: { paid_until: string | null; suspended?: boolean } | null | undefined, now = Date.now()) =>
  !!l && !l.suspended && !!l.paid_until && Date.parse(l.paid_until) > now;

const TZ = 'Africa/Lagos';
/** Lagos weekday (0 Sunday) and minutes since midnight. */
export function lagosClock(d: Date) {
  const p = new Intl.DateTimeFormat('en-GB', { timeZone: TZ, weekday: 'short', hour: '2-digit', minute: '2-digit', hour12: false }).formatToParts(d);
  const get = (t: string) => p.find((x) => x.type === t)?.value || '';
  const day = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].indexOf(get('weekday'));
  return { day, mins: (Number(get('hour')) % 24) * 60 + Number(get('minute')) };
}
const toMins = (hm: string) => { const [h, m] = hm.split(':').map(Number); return (h || 0) * 60 + (m || 0); };
export function isOpen(s: PhoneSettings, d = new Date()) {
  const { day, mins } = lagosClock(d);
  return s.hours.days.includes(day) && mins >= toMins(s.hours.start) && mins < toMins(s.hours.end);
}

export const DAY_NAMES = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const hourLabel = (h: number) => `${((h + 11) % 12) + 1}${h < 12 ? ' AM' : ' PM'}`;
export const hourRange = (h: number, n = 1) => `${hourLabel(h)} to ${hourLabel((h + n) % 24)}`;

export type PhoneStats = {
  days: number; total: number; answered: number; missed: number; voicemail: number; outsideHours: number;
  answerRate: number; avgTalk: number; avgWait: number; abandoned: number; trend: number | null;
  byHour: { calls: number; missed: number }[]; byDay: number[];
  busiest: { day: number; hour: number; calls: number } | null; worstHour: { hour: number; calls: number; missed: number } | null;
  newCallers: number; repeatCallers: number;
  callBack: { number: string; name: string; tries: number; last: string }[];
  advice: string[];
};

/** Smart Analytics over the last `days` days. `names` maps +234… to a Network contact's name. */
export function phoneStats(all: Call[], s: PhoneSettings, names: Record<string, string> = {}, days = 30, now = Date.now()): PhoneStats {
  const from = now - days * 864e5;
  const done = all.filter((c) => c.status !== 'live');
  const calls = done.filter((c) => c.direction === 'in' && Date.parse(c.started_at) >= from);
  const before = done.filter((c) => c.direction === 'in' && Date.parse(c.started_at) >= from - days * 864e5 && Date.parse(c.started_at) < from).length;
  const answered = calls.filter((c) => c.status === 'answered');
  const missedish = (c: Call) => c.status === 'missed' || c.status === 'voicemail' || c.status === 'closed';
  const byHour = Array.from({ length: 24 }, () => ({ calls: 0, missed: 0 }));
  const byDay = Array(7).fill(0) as number[];
  const grid = new Map<string, number>();
  for (const c of calls) {
    const { day, mins } = lagosClock(new Date(c.started_at));
    const h = Math.floor(mins / 60);
    byHour[h].calls++; if (missedish(c)) byHour[h].missed++;
    byDay[day]++;
    grid.set(`${day}:${h}`, (grid.get(`${day}:${h}`) || 0) + 1);
  }
  let busiest: PhoneStats['busiest'] = null;
  for (const [k, n] of grid) if (!busiest || n > busiest.calls) busiest = { day: Number(k.split(':')[0]), hour: Number(k.split(':')[1]), calls: n };
  let worstHour: PhoneStats['worstHour'] = null;
  byHour.forEach((b, hour) => { if (b.calls >= 3 && b.missed / b.calls >= 0.4 && (!worstHour || b.missed > worstHour.missed)) worstHour = { hour, ...b }; });

  // Who's still waiting for a call back: their latest inbound call wasn't answered, and nobody called them since.
  const seen = new Map<string, number>();
  for (const c of done) if (c.direction === 'in') seen.set(c.caller, (seen.get(c.caller) || 0) + 1);
  const last = new Map<string, Call>();
  for (const c of [...done].sort((a, b) => Date.parse(a.started_at) - Date.parse(b.started_at))) if (c.caller) last.set(c.caller, c);
  const callBack = [...last.values()]
    .filter((c) => c.direction === 'in' && missedish(c) && Date.parse(c.started_at) >= from)
    .map((c) => ({ number: c.caller, name: names[c.caller] || '', tries: calls.filter((x) => x.caller === c.caller && missedish(x) && Date.parse(x.started_at) >= Date.parse(c.started_at) - 3 * 864e5).length, last: c.started_at }))
    .sort((a, b) => b.tries - a.tries || Date.parse(b.last) - Date.parse(a.last));

  const callers = new Set(calls.map((c) => c.caller));
  const repeatCallers = [...callers].filter((n) => calls.filter((c) => c.caller === n).length > 1).length;
  const newCallers = [...callers].filter((n) => (seen.get(n) || 0) === calls.filter((c) => c.caller === n).length).length;
  const queued = calls.filter((c) => c.route === 'queue');
  const abandoned = queued.filter((c) => c.status !== 'answered').length;
  const avg = (xs: number[]) => (xs.length ? Math.round(xs.reduce((a, b) => a + b, 0) / xs.length) : 0);
  const outsideHours = calls.filter((c) => c.outside_hours).length;
  const st: PhoneStats = {
    days, total: calls.length, answered: answered.length, missed: calls.filter((c) => c.status === 'missed' || c.status === 'closed').length,
    voicemail: calls.filter((c) => c.status === 'voicemail').length, outsideHours,
    answerRate: calls.length ? Math.round((answered.length / calls.length) * 100) : 0,
    avgTalk: avg(answered.map((c) => c.talk_seconds)), avgWait: avg(queued.map((c) => c.wait_seconds)), abandoned,
    trend: before >= 10 ? Math.round(((calls.length - before) / before) * 100) : null,
    byHour, byDay, busiest, worstHour, newCallers, repeatCallers, callBack, advice: [],
  };
  st.advice = advise(st, s, calls);
  return st;
}

function advise(st: PhoneStats, s: PhoneSettings, calls: Call[]): string[] {
  const out: string[] = [];
  if (!st.total) return ['No calls yet in this period. Put your business number on your card page and WhatsApp profile so customers can find it.'];
  if (st.callBack.length) out.push(`${st.callBack.length} ${st.callBack.length === 1 ? 'caller is' : 'callers are'} still waiting for a call back. Calling back within the hour wins far more of them.`);
  if (st.worstHour) out.push(`You miss most calls from ${hourRange(st.worstHour.hour)} (${st.worstHour.missed} of ${st.worstHour.calls}). Add a second forwarding number for that hour, or keep the queue on so callers hold instead of hanging up.`);
  if (st.outsideHours / st.total >= 0.15) {
    const end = toMins(s.hours.end);
    const late = calls.filter((c) => c.outside_hours && lagosClock(new Date(c.started_at)).mins >= end && lagosClock(new Date(c.started_at)).mins < end + 60).length;
    out.push(`${Math.round((st.outsideHours / st.total) * 100)}% of calls came outside your hours.${late ? ` Staying open one hour longer would have caught ${late} of them.` : ''}`);
  }
  if (st.busiest && st.busiest.calls >= 3) out.push(`${DAY_NAMES[st.busiest.day]}s from ${hourRange(st.busiest.hour)} are your busiest time. Keep it free of meetings, or have someone ready to take calls.`);
  const quiet = st.byDay.map((n, d) => [n, d]).filter(([, d]) => s.hours.days.includes(d)).sort((a, b) => a[0] - b[0])[0];
  if (quiet && st.total >= 10 && quiet[0] <= st.total / 20) out.push(`${DAY_NAMES[quiet[1]]} is your quietest open day. It's a good day for visits and deep work.`);
  if (st.abandoned && st.abandoned >= 3) out.push(`${st.abandoned} callers hung up while on hold${st.avgWait ? ` after about ${Math.round(st.avgWait / 60) || 1} min` : ''}. A shorter greeting, or a second number to ring, cuts that wait.`);
  if (st.trend !== null && Math.abs(st.trend) >= 20) out.push(`Calls are ${st.trend > 0 ? 'up' : 'down'} ${Math.abs(st.trend)}% on the ${st.days} days before.${st.trend < 0 ? ' Check that your number is still on your page, ads and receipts.' : ''}`);
  if (st.repeatCallers && st.repeatCallers / Math.max(1, st.total) > 0.3) out.push(`${st.repeatCallers} people called more than once. Add them to Network so you see who they are when they ring.`);
  return out.slice(0, 6);
}
