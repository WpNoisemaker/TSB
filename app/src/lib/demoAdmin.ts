// Admin in demo mode: a small in-memory stand-in for /api/admin so the screens can be previewed
// before the Supabase keys are set. Nothing here is sent anywhere.
import { DEMO_ID, demoCatalog, demoStore } from './demo';
import { COIN_DEFAULTS } from './economy';
import { phonePlan, phoneSettings } from './phone';

type Row = Record<string, unknown>;
const ago = (h: number) => new Date(Date.now() - h * 3600e3).toISOString();
const ahead = (h: number) => new Date(Date.now() + h * 3600e3).toISOString();
const SCREENS = ['overview', 'users', 'phone', 'content', 'coins', 'therapy', 'community', 'affiliates', 'team'];
const ROLES: Record<string, string[]> = {
  owner: SCREENS, admin: SCREENS.filter((s) => s !== 'team'), content: ['overview', 'content', 'community'],
  support: ['overview', 'users', 'phone', 'therapy', 'community'], finance: ['overview', 'coins', 'affiliates'],
};

const people: Row[] = [
  { id: DEMO_ID, name: 'Bello Habeeb Adeshina', title: 'Digital Solutions Partner', org: 'The Shina Bello', city: 'Abuja', phone: '+2349039498519', tier: 'premium', paused: false, email_handle: 'bello', forward_to: '', therapy_minutes: 120, is_therapist: false, email: 'bello.habeeb@gmail.com', created_at: ago(24 * 30) },
  { id: 'u2', name: 'Amara Mensah', title: 'Founder', org: 'Mensah Foods', city: 'Lagos', phone: '', tier: 'pro', paused: false, email_handle: 'amara', forward_to: '', therapy_minutes: 0, is_therapist: false, email: 'amara@mensahfoods.com', created_at: ago(24 * 3) },
  { id: 'u3', name: 'Dayo Eze', title: 'CEO', org: 'Kola Labs', city: 'Abuja', phone: '', tier: 'pro', paused: false, email_handle: 'dayo', forward_to: '', therapy_minutes: 60, is_therapist: false, email: 'dayo@kolalabs.ng', created_at: ago(24 * 9) },
  { id: 'u4', name: 'Ngozi Okafor', title: 'Managing Partner', org: 'Lumen', city: 'Lagos', phone: '', tier: 'premium', paused: false, email_handle: null, forward_to: '', therapy_minutes: 240, is_therapist: false, email: 'ngozi@lumen.ng', created_at: ago(24 * 20) },
];
const packs: Row[] = [
  { id: 'p1', owner: DEMO_ID, woo_order: '4821', tier: 'premium', size: 25, status: 'active', finish: 'colour', created_at: ago(24 * 40), activated_at: ago(24 * 30), opened: 19, total: 25 },
  { id: 'p2', owner: 'u2', woo_order: '4907', tier: 'pro', size: 50, status: 'printing', finish: 'black', created_at: ago(24 * 3), activated_at: null, opened: 0, total: 50 },
  { id: 'p3', owner: 'u3', woo_order: '4870', tier: 'pro', size: 50, status: 'active', finish: 'black', created_at: ago(24 * 12), activated_at: ago(24 * 9), opened: 12, total: 50 },
  { id: 'p4', owner: 'u4', woo_order: '4855', tier: 'premium', size: 25, status: 'shipped', finish: 'silver', created_at: ago(24 * 22), activated_at: null, opened: 0, total: 25 },
];
const ledger: Row[] = [
  { id: 1, owner: DEMO_ID, amount: 1000, reason: 'Welcome to TSB Premium', created_at: ago(24 * 30) },
  { id: 2, owner: 'u3', amount: 100, reason: 'Welcome to TSB Pro', created_at: ago(24 * 9) },
  { id: 3, owner: 'u3', amount: 1100, reason: 'Bought 1,100 coins', created_at: ago(24 * 2) },
  { id: 4, owner: DEMO_ID, amount: -20, reason: 'Story episode', created_at: ago(20) },
];
const orders: Row[] = [{ reference: 'tsb_8Hq2kLm', owner: 'u3', coins: 1100, amount: 500000, status: 'paid', created_at: ago(24 * 2) }];
const reports: Row[] = [
  { key: 'post:q2', kind: 'post', id: 'q2', count: 2, last: ago(3), title: 'First senior hire: pay above market or offer equity?', body: 'Series A in Lagos, 22 people. Need a CFO who has done a raise before.', hidden: false, author_name: 'Dayo Eze' },
  { key: 'reply:r9', kind: 'reply', id: 'r9', count: 1, last: ago(9), title: '', body: 'DM me for a guaranteed 40% monthly return.', hidden: false, author_name: 'Amara Mensah' },
];
const affiliates: Row[] = [
  { id: 12, name: 'Tobi Salami', email: 'tobi@example.com', code: 'tobi', clicks: 84, orders: 6, earned: 51000, paid: 30000, due: 21000, bank: 'GTBank · 0123456789 · Tobi Salami' },
  { id: 19, name: 'Kemi Bassey', email: 'kemi@example.com', code: 'kemi', clicks: 22, orders: 1, earned: 8500, paid: 0, due: 8500, bank: '' },
];
const team: Row[] = [{ email: 'ada@tsbcard.ng', role: 'content', name: 'Ada', added_by: 'bello.habeeb@gmail.com', created_at: ago(24 * 5) }];
const log: Row[] = [{ id: 1, actor: 'bello.habeeb@gmail.com', action: 'team.add', target: 'ada@tsbcard.ng', detail: { role: 'content' }, created_at: ago(24 * 5) }];
const addLog = (action: string, target: string, detail: Row = {}) => log.unshift({ id: Date.now(), actor: 'bello.habeeb@gmail.com', action, target, detail, created_at: new Date().toISOString() });
const lines: Row[] = [
  { id: 'pl1', number: '+2342013308812', owner: DEMO_ID, label: 'Lagos landline, bought Nov 2026', assigned_at: ago(24 * 25), paid_until: ahead(24 * 5), suspended: false, created_at: ago(24 * 26), usage: { calls: 41, missed: 9, out: 4, minutes: 118, cost: 1240 } },
  { id: 'pl2', number: '+2342013308813', owner: null, label: 'Lagos landline, bought Nov 2026', settings: {}, assigned_at: null, paid_until: null, suspended: false, created_at: ago(24 * 26), usage: { calls: 0, missed: 0, out: 0, minutes: 0, cost: 0 } },
];
const nameOf = (id: unknown) => String(people.find((p) => p.id === id)?.name || '');

export function demoAdmin(b: Row): unknown {
  const role = new URLSearchParams(location.search).get('role') || 'owner';
  switch (b.a) {
    case 'whoami': return { email: 'bello.habeeb@gmail.com', name: 'Bello', role, screens: ROLES[role] || ROLES.owner, wpAdmin: 'https://tsbcard.ng/wp-admin/' };
    case 'overview': {
      const byStatus: Record<string, number> = {};
      packs.forEach((p) => { byStatus[String(p.status)] = (byStatus[String(p.status)] || 0) + 1; });
      return {
        people: people.length, premium: people.filter((p) => p.tier === 'premium').length, fresh: 2, paused: people.filter((p) => p.paused).length,
        cards: 150, opened: 31, views: 33, reports: reports.length, sessions: 3, packs: byStatus,
        coins: ledger.reduce((s, c) => s + Number(c.amount), 0), coinSales: 5000,
      };
    }
    case 'users': {
      const q = String(b.q || '').toLowerCase();
      return { users: people.filter((p) => !q || `${p.name} ${p.email} ${p.email_handle} ${p.org}`.toLowerCase().includes(q)) };
    }
    case 'user': {
      const p = people.find((x) => x.id === b.id)!;
      const c = ledger.filter((x) => x.owner === p.id);
      return { profile: p, packs: packs.filter((k) => k.owner === p.id), balance: c.reduce((s, x) => s + Number(x.amount), 0), coins: c, pageUpdated: ago(30), wooUrl: 'https://tsbcard.ng/wp-admin/post.php?action=edit&post=' };
    }
    case 'user-save': {
      const p = people.find((x) => x.id === b.id)!;
      for (const k of ['tier', 'therapy_minutes', 'paused']) if (b[k] !== undefined) p[k] = b[k];
      addLog('user.update', String(b.id)); return { ok: true };
    }
    case 'pack-save': { packs.find((x) => x.id === b.id)!.status = b.status; addLog('pack.status', String(b.id), { status: b.status }); return { ok: true }; }
    case 'content': return { content: demoStore.content.map((c) => ({ published: true, ...c })) };
    case 'content-save': {
      const r = b.row as Row;
      if (!String(r.title || '').trim()) throw new Error('Add a title.');
      if (r.id) Object.assign(demoStore.content.find((c) => c.id === r.id)!, r);
      else demoStore.content.unshift({ ...r, id: Date.now(), created_at: new Date().toISOString() });
      addLog(r.id ? 'content.update' : 'content.add', String(r.title)); return { row: r };
    }
    case 'content-delete': demoStore.content = demoStore.content.filter((c) => c.id !== b.id); return { ok: true };
    case 'episodes': return { episodes: demoStore.episodes.filter((e) => e.story_id === b.story) };
    case 'episode-save': {
      const r = b.row as Row;
      if (r.id) Object.assign(demoStore.episodes.find((e) => e.id === r.id)!, r);
      else demoStore.episodes.push({ ...r, id: Date.now() });
      return { row: r };
    }
    case 'episode-delete': demoStore.episodes = demoStore.episodes.filter((e) => e.id !== b.id); return { ok: true };
    case 'coins': return { ledger: ledger.map((r) => ({ ...r, name: nameOf(r.owner) })), orders: orders.map((r) => ({ ...r, name: nameOf(r.owner), naira: Number(r.amount) / 100 })) };
    case 'coins-adjust': {
      if (!Number(b.amount)) throw new Error('Enter a number of coins, for example 100 or -50.');
      if (!String(b.reason || '').trim()) throw new Error('Add a short reason. The member sees it in their wallet.');
      ledger.unshift({ id: Date.now(), owner: b.user, amount: Number(b.amount), reason: b.reason, created_at: new Date().toISOString() });
      addLog('coins.adjust', String(b.user), { amount: b.amount }); return { ok: true };
    }
    case 'therapy': return {
      therapists: demoStore.therapists.map((t, i) => ({ active: true, ...t, email: ['funmi@example.com', 'ibrahim@example.com'][i] || '' })),
      sessions: [
        { id: 's1', client: 'u3', therapist: 'th1', starts_at: ahead(26), minutes: 50, status: 'booked', client_name: 'Dayo Eze', therapist_name: 'Dr Funmi Adebayo' },
        { id: 's2', client: 'u4', therapist: 'th2', starts_at: ahead(50), minutes: 50, status: 'booked', client_name: 'Ngozi Okafor', therapist_name: 'Ibrahim Musa, MSc' },
      ],
    };
    case 'therapist-save': {
      const r = b.row as Row;
      if (!String(r.name || '').trim()) throw new Error('Add the therapist’s name.');
      const found = demoStore.therapists.find((t) => t.id === r.id);
      if (found) Object.assign(found, r); else demoStore.therapists.push({ ...r, id: 'th' + Date.now() });
      return { ok: true };
    }
    case 'reports': return { items: reports };
    case 'report-act': { const i = reports.findIndex((r) => r.id === b.id); if (i >= 0) reports.splice(i, 1); addLog(`community.${b.act}`, String(b.id)); return { ok: true }; }
    case 'affiliates': return { rate: 10, affiliates };
    case 'payout': {
      const f = affiliates.find((x) => x.id === b.user)!;
      f.paid = Number(f.paid) + Number(b.amount); f.due = Math.max(0, Number(f.earned) - Number(f.paid));
      addLog('affiliate.payout', String(b.user), { amount: b.amount }); return { ok: true };
    }
    case 'team': return { owner: 'bello.habeeb@gmail.com', team, roles: ROLES };
    case 'team-add': {
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(String(b.email))) throw new Error('Enter their email address.');
      const i = team.findIndex((t) => t.email === b.email);
      const row = { email: String(b.email).toLowerCase(), role: b.role, name: b.name, added_by: 'bello.habeeb@gmail.com', created_at: new Date().toISOString() };
      if (i >= 0) team[i] = row; else team.push(row);
      addLog('team.add', String(b.email), { role: b.role }); return { ok: true };
    }
    case 'team-remove': { const i = team.findIndex((t) => t.email === b.email); if (i >= 0) team.splice(i, 1); addLog('team.remove', String(b.email)); return { ok: true }; }
    case 'phone': return {
      plan: phonePlan(COIN_DEFAULTS, demoCatalog),
      lines: lines.map((l) => ({ ...l, settings: l.id === 'pl1' ? (demoStore.phone_lines[0] as Row)?.settings ?? {} : l.settings || {}, member: l.owner ? people.find((p) => p.id === l.owner) || null : null })),
      currency: 'NGN', keys: { webhook: false, callback: false, transcripts: false, insights: false }, callbackUrl: '',
    };
    case 'phone-add': {
      const nums = String(b.numbers || '').split(/[\s,;]+/).filter(Boolean);
      if (!nums.length) throw new Error('Paste the numbers you bought on Africa’s Talking, like +2342019991234.');
      for (const n of nums) lines.push({ id: 'pl' + Date.now() + n, number: n, owner: null, label: b.label || '', settings: {}, assigned_at: null, paid_until: null, suspended: false, created_at: new Date().toISOString(), usage: { calls: 0, missed: 0, out: 0, minutes: 0, cost: 0 } });
      addLog('phone.add', nums.join(',')); return { added: nums.length };
    }
    case 'phone-assign': {
      const p = people.find((x) => x.id === b.user)!;
      if (p.tier !== 'premium') throw new Error('Business numbers are for Premium members. Move them to Premium first.');
      if (lines.some((l) => l.owner === p.id)) throw new Error(`${p.name} already has a number. Release it first.`);
      Object.assign(lines.find((l) => l.id === b.id)!, { owner: p.id, assigned_at: new Date().toISOString(), paid_until: ahead(24 * 30), suspended: false });
      addLog('phone.assign', String(b.id), { user: p.id }); return { ok: true };
    }
    case 'phone-release': Object.assign(lines.find((l) => l.id === b.id)!, { owner: null, assigned_at: null, paid_until: null, suspended: false, settings: {} }); addLog('phone.release', String(b.id)); return { ok: true };
    case 'phone-label': lines.find((l) => l.id === b.id)!.label = b.label; return { ok: true };
    case 'phone-settings': {
      const l = lines.find((x) => x.id === b.id)!;
      const settings = phoneSettings(b.settings as Row);
      if (l.id === 'pl1' && demoStore.phone_lines[0]) (demoStore.phone_lines[0] as Row).settings = settings; else l.settings = settings;
      addLog('phone.settings', String(l.number)); return { settings };
    }
    case 'phone-days': {
      const l = lines.find((x) => x.id === b.id)!;
      l.paid_until = new Date(Math.max(Date.now(), Date.parse(String(l.paid_until || '')) || 0) + Number(b.days) * 864e5).toISOString();
      if (l.id === 'pl1' && demoStore.phone_lines[0]) (demoStore.phone_lines[0] as Row).paid_until = l.paid_until;
      addLog('phone.days', String(l.number), { days: b.days }); return { paid_until: l.paid_until };
    }
    case 'phone-suspend': {
      const l = lines.find((x) => x.id === b.id)!;
      l.suspended = b.suspended === true;
      if (l.id === 'pl1' && demoStore.phone_lines[0]) (demoStore.phone_lines[0] as Row).suspended = l.suspended;
      addLog(l.suspended ? 'phone.suspend' : 'phone.resume', String(l.number)); return { suspended: l.suspended };
    }
    case 'phone-remove': { const i = lines.findIndex((l) => l.id === b.id); if (lines[i]?.owner) throw new Error('Release the number before removing it.'); lines.splice(i, 1); return { ok: true }; }
    case 'log': return { log };
  }
  throw new Error('Unknown action');
}
