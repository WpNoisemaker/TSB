// Demo of the therapist's area: open the app with ?therapist to see it as Dr Funmi Adebayo would.
import { DEMO_ID, demoStore } from './demo';

const isDemoTherapist = (() => {
  try {
    if (new URLSearchParams(location.search).has('therapist')) sessionStorage.setItem('tsb-demo-therapist', '1');
    return sessionStorage.getItem('tsb-demo-therapist') === '1';
  } catch { return false; }
})();
if (isDemoTherapist) Object.assign(demoStore.profiles[0], { name: 'Dr Funmi Adebayo', is_therapist: true });

const at = (h: number) => new Date(Date.now() + h * 3600e3).toISOString();
const me = { id: DEMO_ID, name: 'Dr Funmi Adebayo', credentials: 'Clinical psychologist · MDCN registered', bio: '', active: true,
  slots: [{ day: 2, start: '18:00' }, { day: 4, start: '18:00' }, { day: 6, start: '10:00' }] };
const pay = { rate: 15000, bank_name: 'GTBank', account_number: '0123456789', account_name: 'Funmilayo Adebayo' };
const sessions = [
  { id: 'ts1', client: 'u3', client_name: 'Dayo', starts_at: at(-24 * 9), minutes: 50, status: 'booked' },
  { id: 'ts2', client: 'u4', client_name: 'Ngozi', starts_at: at(-24 * 5), minutes: 50, status: 'booked' },
  { id: 'ts3', client: 'u2', client_name: 'Amara', starts_at: at(-24 * 2), minutes: 50, status: 'cancelled' },
  { id: 'ts4', client: 'u3', client_name: 'Dayo', starts_at: at(-0.2), minutes: 50, status: 'booked' },
  { id: 'ts5', client: 'u4', client_name: 'Ngozi', starts_at: at(26), minutes: 50, status: 'booked' },
  { id: 'ts6', client: 'u2', client_name: 'Amara', starts_at: at(74), minutes: 50, status: 'booked' },
  { id: 'ts7', client: 'u5', client_name: 'Tobi', starts_at: at(98), minutes: 50, status: 'booked' },
];
const payouts: { id: string; amount: number; status: string; note: string; created_at: string }[] = [
  { id: 'p1', amount: 30000, status: 'paid', note: '', created_at: at(-24 * 20) },
];
const earlier = 2; // sessions done before the last two months
if (isDemoTherapist) (demoStore.therapy_messages ||= []).push(
  { id: 101, session_id: 'ts4', sender: 'u3', body: 'Good evening, doctor. I’m here.', created_at: at(-0.15) },
  { id: 102, session_id: 'ts4', sender: DEMO_ID, body: 'Good evening, Dayo. How has the week been since we last spoke?', created_at: at(-0.14) },
  { id: 103, session_id: 'ts4', sender: 'u3', body: 'Busy, but I kept to switching off after 8pm most days.', created_at: at(-0.1) },
);

function money() {
  const done = sessions.filter((s) => s.status === 'booked' && Date.parse(s.starts_at) + s.minutes * 60000 < Date.now()).length + earlier;
  const earned = done * pay.rate;
  const paid = payouts.filter((p) => p.status === 'paid').reduce((s, p) => s + p.amount, 0);
  const pending = payouts.filter((p) => p.status === 'requested').reduce((s, p) => s + p.amount, 0);
  return { earned, paid, pending, available: Math.max(0, earned - paid - pending), sessionsDone: done, payouts };
}

export function demoTherapist(b: Record<string, unknown>): unknown {
  switch (b.a) {
    case 'th-home': return structuredClone({ me, pay, sessions, ...money() });
    case 'th-slots': me.slots = b.slots as typeof me.slots; return { slots: me.slots };
    case 'th-bank': Object.assign(pay, b); return { ok: true };
    case 'th-withdraw': {
      const m = money();
      if (Number(b.amount) > m.available) throw new Error(`You can withdraw up to ₦${m.available.toLocaleString('en-NG')}.`);
      payouts.unshift({ id: 'p' + Date.now(), amount: Number(b.amount), status: 'requested', note: '', created_at: new Date().toISOString() });
      return { ok: true };
    }
    case 'th-cancel': { const s = sessions.find((x) => x.id === b.id); if (s) s.status = 'cancelled'; return { ok: true }; }
  }
  throw new Error('Unknown action');
}
