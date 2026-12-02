// The TSB team's admin area (app.tsbcard.ng/admin). One endpoint, one action per call: POST {a, ...}.
// Who you are comes from your Supabase sign-in; what you may do comes from your role, checked here
// on every call. The owner is OWNER_EMAIL; everyone else is a row in `team`. Every change is logged.
import type { VercelRequest } from '@vercel/node';
import { db, env, handle, HttpError, user, callWp, clean, isEmail, notify } from '../server/lib.js';
import { linePlan, phoneEnv, validSettings, webhookUrl } from '../server/phone.js';
import { send } from '../server/mail.js';

const SCREENS = ['overview', 'users', 'phone', 'content', 'coins', 'therapy', 'community', 'affiliates', 'team'] as const;
type Screen = (typeof SCREENS)[number];
type Role = 'owner' | 'admin' | 'content' | 'support' | 'finance';
const ROLES: Record<Role, Screen[]> = {
  owner: [...SCREENS],
  admin: SCREENS.filter((s) => s !== 'team'),
  content: ['overview', 'content', 'community'],
  support: ['overview', 'users', 'phone', 'therapy', 'community'],
  finance: ['overview', 'coins', 'affiliates'],
};
const TEAM_ROLES = ['admin', 'content', 'support', 'finance'] as const;
const PACK_STATUSES = ['ordered', 'proof', 'approved', 'printing', 'shipped', 'delivered', 'active', 'cancelled'];

/** Which screen each action belongs to. An action is allowed when the caller's role has its screen. */
const ACTIONS: Record<string, Screen> = {
  whoami: 'overview', overview: 'overview',
  users: 'users', user: 'users', 'user-save': 'users', 'pack-save': 'users',
  content: 'content', 'content-save': 'content', 'content-delete': 'content', episodes: 'content', 'episode-save': 'content', 'episode-delete': 'content',
  coins: 'coins', 'coins-adjust': 'coins',
  phone: 'phone', 'phone-add': 'phone', 'phone-assign': 'phone', 'phone-release': 'phone', 'phone-remove': 'phone', 'phone-label': 'phone',
  'phone-settings': 'phone', 'phone-days': 'phone', 'phone-suspend': 'phone',
  therapy: 'therapy', 'therapist-save': 'therapy',
  reports: 'community', 'report-act': 'community',
  affiliates: 'affiliates', payout: 'affiliates',
  team: 'team', 'team-add': 'team', 'team-remove': 'team', log: 'team',
};

async function whoIs(req: VercelRequest) {
  const u = await user(req);
  const email = (u.email || '').toLowerCase();
  if (env.ownerEmail && email === env.ownerEmail) return { email, role: 'owner' as Role, name: '' };
  const { data } = await db().from('team').select('role, name').eq('email', email).maybeSingle();
  if (!data) throw new HttpError(403, 'This account isn’t on the TSB team.');
  return { email, role: data.role as Role, name: data.name as string };
}

/** Sign-in emails for every account, id → email. Fine for thousands of accounts. */
async function emails() {
  const map = new Map<string, string>();
  for (let page = 1; page <= 20; page++) {
    const { data, error } = await db().auth.admin.listUsers({ page, perPage: 1000 });
    if (error) throw error;
    for (const u of data.users) map.set(u.id, (u.email || '').toLowerCase());
    if (data.users.length < 1000) break;
  }
  return map;
}
async function idForEmail(email: string) {
  for (const [id, e] of await emails()) if (e === email) return id;
  return null;
}
/** An account to sign in with: the existing one for this email, or a new one. */
async function ensureAccount(email: string, name: string) {
  const found = await idForEmail(email);
  if (found) return found;
  const { data, error } = await db().auth.admin.createUser({ email, email_confirm: true, user_metadata: { name } });
  if (error || !data.user) throw new HttpError(400, error?.message || 'Could not create that account.');
  return data.user.id;
}

const must = <T>(r: { data: T; error: { message: string } | null }) => {
  if (r.error) throw new HttpError(400, r.error.message);
  return r.data;
};
const count = async (q: PromiseLike<{ count: number | null; error: { message: string } | null }>) => (await q).count ?? 0;
const daysAgo = (n: number) => new Date(Date.now() - n * 864e5).toISOString();

export default handle(async (req: VercelRequest) => {
  if (req.method !== 'POST') throw new HttpError(405, 'Method not allowed');
  const b = (req.body || {}) as Record<string, unknown>;
  const a = String(b.a || '');
  const screen = ACTIONS[a];
  if (!screen) throw new HttpError(400, 'Unknown action');
  const me = await whoIs(req);
  if (!ROLES[me.role].includes(screen)) throw new HttpError(403, 'Your role can’t open this part of Admin.');
  const log = (action: string, target: string, detail: Record<string, unknown> = {}) =>
    db().from('admin_log').insert({ actor: me.email, action, target, detail }).then(() => undefined);

  switch (a) {
    case 'whoami':
      return { email: me.email, name: me.name, role: me.role, screens: ROLES[me.role], wpAdmin: `${env.wpUrl}/wp-admin/` };

    case 'overview': {
      const P = () => db().from('profiles').select('id', { count: 'exact', head: true });
      const [people, premium, fresh, paused, cards, opened, views, reports, sessions, packs, coinRows, sales] = await Promise.all([
        count(P()), count(P().eq('tier', 'premium')), count(P().gte('created_at', daysAgo(7))), count(P().eq('paused', true)),
        count(db().from('cards').select('id', { count: 'exact', head: true })),
        count(db().from('cards').select('id', { count: 'exact', head: true }).not('first_opened_at', 'is', null)),
        count(db().from('page_events').select('id', { count: 'exact', head: true }).eq('type', 'page_view').gte('created_at', daysAgo(7))),
        count(db().from('reports').select('id', { count: 'exact', head: true }).is('resolved_at', null)),
        count(db().from('therapy_sessions').select('id', { count: 'exact', head: true }).eq('status', 'booked').gte('starts_at', new Date().toISOString())),
        db().from('packs').select('status').limit(10000),
        db().from('coins').select('amount').limit(100000),
        db().from('coin_orders').select('amount').eq('status', 'paid').gte('created_at', daysAgo(30)),
      ]);
      const byStatus: Record<string, number> = {};
      for (const p of packs.data || []) byStatus[p.status] = (byStatus[p.status] || 0) + 1;
      const coins = (coinRows.data || []).reduce((s, c) => s + c.amount, 0);
      return {
        people, premium, fresh, paused, cards, opened, views, reports, sessions, packs: byStatus,
        coins, coinSales: Math.round((sales.data || []).reduce((s, o) => s + o.amount, 0) / 100),
      };
    }

    // ---------- Users and cards ----------
    case 'users': {
      const q = clean(b.q, 80).toLowerCase();
      const [rows, mail] = await Promise.all([
        db().from('profiles').select('id, name, title, org, tier, paused, email_handle, created_at').order('created_at', { ascending: false }).limit(5000),
        emails(),
      ]);
      const list = (must(rows) || [])
        .map((p) => ({ ...p, email: mail.get(p.id) || '' }))
        .filter((p) => !q || `${p.name} ${p.email} ${p.email_handle || ''} ${p.org}`.toLowerCase().includes(q))
        .slice(0, 60);
      return { users: list };
    }
    case 'user': {
      const id = String(b.id);
      const [p, packs, coins, pg, authUser] = await Promise.all([
        db().from('profiles').select('id, name, title, org, city, phone, tier, paused, email_handle, forward_to, therapy_minutes, is_therapist, created_at').eq('id', id).single(),
        db().from('packs').select('id, woo_order, tier, size, status, finish, printed, created_at, activated_at, cards(card_no, first_opened_at)').eq('owner', id).order('created_at', { ascending: false }),
        db().from('coins').select('amount, reason, created_at').eq('owner', id).order('created_at', { ascending: false }).limit(200),
        db().from('pages').select('updated_at').eq('owner', id).maybeSingle(),
        db().auth.admin.getUserById(id),
      ]);
      const profile = must(p);
      const c = coins.data || [];
      return {
        profile: { ...profile, email: authUser.data.user?.email || '' },
        packs: (must(packs) || []).map((k) => {
          const cards = (k.cards as { card_no: number; first_opened_at: string | null }[]) || [];
          return { ...k, cards: undefined, opened: cards.filter((x) => x.first_opened_at).length, total: cards.length };
        }),
        balance: c.reduce((s, x) => s + x.amount, 0),
        coins: c.slice(0, 20),
        pageUpdated: pg.data?.updated_at || null,
        wooUrl: `${env.wpUrl}/wp-admin/post.php?action=edit&post=`,
      };
    }
    case 'user-save': {
      const id = String(b.id);
      const patch: Record<string, unknown> = {};
      if (b.tier === 'pro' || b.tier === 'premium') patch.tier = b.tier;
      if (b.therapy_minutes !== undefined) patch.therapy_minutes = Math.max(0, Math.min(6000, Math.round(Number(b.therapy_minutes) || 0)));
      if (typeof b.paused === 'boolean') patch.paused = b.paused;
      if (!Object.keys(patch).length) throw new HttpError(400, 'Nothing to change.');
      must(await db().from('profiles').update(patch).eq('id', id));
      await log('user.update', id, patch);
      return { ok: true };
    }
    case 'pack-save': {
      const status = String(b.status);
      if (!PACK_STATUSES.includes(status)) throw new HttpError(400, 'Unknown status.');
      must(await db().from('packs').update({ status }).eq('id', String(b.id)));
      await log('pack.status', String(b.id), { status });
      return { ok: true };
    }

    // ---------- Business phone numbers ----------
    case 'phone': {
      const month = new Date(); month.setUTCDate(1); month.setUTCHours(0, 0, 0, 0);
      const [lines, calls] = await Promise.all([
        db().from('phone_lines').select('id, number, owner, label, settings, assigned_at, paid_until, suspended, created_at').order('created_at'),
        db().from('calls').select('line_id, status, direction, seconds, cost, currency, started_at').gte('started_at', month.toISOString()).limit(100000),
      ]);
      const ids = [...new Set((lines.data || []).map((l) => l.owner).filter(Boolean))];
      const { data: names } = ids.length ? await db().from('profiles').select('id, name, tier, org').in('id', ids) : { data: [] };
      const who = Object.fromEntries((names || []).map((n) => [n.id, n]));
      const use = new Map<string, { calls: number; missed: number; out: number; minutes: number; cost: number }>();
      let currency = '';
      for (const c of calls.data || []) {
        if (!c.line_id) continue;
        const u = use.get(c.line_id) || { calls: 0, missed: 0, out: 0, minutes: 0, cost: 0 };
        u.calls++; if (c.direction === 'out') u.out++; if (['missed', 'closed'].includes(c.status)) u.missed++;
        u.minutes += Math.ceil((c.seconds || 0) / 60); u.cost += Number(c.cost) || 0; currency ||= c.currency;
        use.set(c.line_id, u);
      }
      const keys = phoneEnv();
      return {
        plan: await linePlan(),
        lines: (must(lines) || []).map((l) => ({ ...l, member: l.owner ? who[l.owner] || null : null, usage: use.get(l.id) || { calls: 0, missed: 0, out: 0, minutes: 0, cost: 0 } })),
        currency, keys,
        // The callback URL holds the webhook key, so only the owner and admins see it.
        callbackUrl: keys.webhook && ['owner', 'admin'].includes(me.role) ? webhookUrl() : '',
      };
    }
    case 'phone-add': {
      const numbers = String(b.numbers || '').split(/[\s,;]+/).map((n) => n.trim()).filter(Boolean)
        .map((n) => (n.startsWith('+') ? '+' + n.replace(/\D/g, '') : n.replace(/\D/g, '').replace(/^0/, '+234').replace(/^234/, '+234')));
      if (!numbers.length) throw new HttpError(400, 'Paste the numbers you bought on Africa’s Talking, like +2342019991234.');
      const bad = numbers.find((n) => !/^\+[1-9]\d{7,14}$/.test(n));
      if (bad) throw new HttpError(400, `${bad} doesn’t look like a phone number.`);
      const label = clean(b.label, 120);
      must(await db().from('phone_lines').upsert(numbers.map((number) => ({ number, label })), { onConflict: 'number', ignoreDuplicates: true }));
      await log('phone.add', numbers.join(','), { label });
      return { added: numbers.length };
    }
    case 'phone-assign': {
      const id = String(b.id), owner = String(b.user);
      const { data: p } = await db().from('profiles').select('id, name, tier, phone, phone_trial_at').eq('id', owner).single();
      if (!p) throw new HttpError(404, 'Member not found.');
      if (p.tier !== 'premium') throw new HttpError(400, 'Business numbers are for Premium members. Move them to Premium first.');
      const { data: has } = await db().from('phone_lines').select('number').eq('owner', owner).maybeSingle();
      if (has) throw new HttpError(400, `${p.name} already has ${has.number}. Release it first.`);
      const { data: line } = await db().from('phone_lines').select('id, number, owner').eq('id', id).single();
      if (!line) throw new HttpError(404, 'Number not found.');
      if (line.owner) throw new HttpError(400, 'That number is already assigned.');
      const plan = await linePlan();
      const now = new Date();
      // The free month starts with a member's first number, once. After that the line works once it's paid for.
      const trial = !p.phone_trial_at ? new Date(now.getTime() + plan.trial_days * 864e5).toISOString() : null;
      const fwd = /^\+234[789]\d{9}$/.test(p.phone || '') ? [p.phone] : [];
      must(await db().from('phone_lines').update({
        owner, assigned_at: now.toISOString(), paid_until: trial, suspended: false, insights: null,
        settings: { forward: fwd },
      }).eq('id', id).is('owner', null));
      if (trial) must(await db().from('profiles').update({ phone_trial_at: now.toISOString() }).eq('id', owner));
      await log('phone.assign', line.number, { user: owner, name: p.name });
      await notify(owner, 'phone', trial
        ? `Your business number is ${line.number}, free for ${plan.trial_days} days. Set your greeting and hours in Me → Business line.`
        : `Your business number is ${line.number}. Pay for a month in Me → Business line to switch it on.`, '/me/phone').catch(() => {});
      return { ok: true };
    }
    case 'phone-release': {
      const { data: line } = await db().from('phone_lines').select('number, owner').eq('id', String(b.id)).single();
      if (!line?.owner) throw new HttpError(400, 'That number isn’t assigned.');
      must(await db().from('phone_lines').update({ owner: null, assigned_at: null, paid_until: null, suspended: false, insights: null, settings: {} }).eq('id', String(b.id)));
      await log('phone.release', line.number, { user: line.owner });
      await notify(line.owner, 'phone', `Your business number ${line.number} has been released. Your call history stays in the app.`, '/me').catch(() => {});
      return { ok: true };
    }
    case 'phone-label':
      must(await db().from('phone_lines').update({ label: clean(b.label, 120) }).eq('id', String(b.id)));
      return { ok: true };
    // Greeting, hours, forwarding, menu and the rest, for any member's line (same checks as the member's own screen).
    case 'phone-settings': {
      const { data: line } = await db().from('phone_lines').select('number, owner').eq('id', String(b.id)).single();
      if (!line?.owner) throw new HttpError(400, 'Assign the number to a member first.');
      const settings = validSettings(b.settings, line.owner);
      must(await db().from('phone_lines').update({ settings }).eq('id', String(b.id)));
      await log('phone.settings', line.number, { user: line.owner });
      return { settings };
    }
    // Add or take away days of service (a goodwill month, a refund, a correction). Owner and admins only.
    case 'phone-days': {
      if (!['owner', 'admin'].includes(me.role)) throw new HttpError(403, 'Only the owner and admins can change paid days.');
      const days = Math.trunc(Number(b.days));
      if (!days || Math.abs(days) > 366) throw new HttpError(400, 'Give a number of days between -366 and 366.');
      const { data: line } = await db().from('phone_lines').select('number, owner, paid_until').eq('id', String(b.id)).single();
      if (!line?.owner) throw new HttpError(400, 'That number isn’t assigned.');
      const from = Math.max(Date.now(), Date.parse(line.paid_until || '') || 0);
      const paid_until = new Date(from + days * 864e5).toISOString();
      must(await db().from('phone_lines').update({ paid_until }).eq('id', String(b.id)));
      await log('phone.days', line.number, { user: line.owner, days, paid_until });
      if (days > 0) await notify(line.owner, 'phone', `TSB added ${days} day${days === 1 ? '' : 's'} to your business line.`, '/me/phone').catch(() => {});
      return { paid_until };
    }
    // Pause a line (abuse, a dispute) without releasing the number. Calls are rejected while it's suspended.
    case 'phone-suspend': {
      if (!['owner', 'admin'].includes(me.role)) throw new HttpError(403, 'Only the owner and admins can suspend a line.');
      const suspended = b.suspended === true;
      const { data: line } = await db().from('phone_lines').select('number, owner').eq('id', String(b.id)).single();
      if (!line) throw new HttpError(404, 'Number not found.');
      must(await db().from('phone_lines').update({ suspended }).eq('id', String(b.id)));
      await log(suspended ? 'phone.suspend' : 'phone.resume', line.number, { user: line.owner, reason: clean(b.reason, 200) });
      if (line.owner) await notify(line.owner, 'phone', suspended
        ? `Your business line ${line.number} is paused by the TSB team. Please contact support.`
        : `Your business line ${line.number} is working again.`, '/me/phone').catch(() => {});
      return { suspended };
    }
    case 'phone-remove': {
      const { data: line } = await db().from('phone_lines').select('number, owner').eq('id', String(b.id)).single();
      if (line?.owner) throw new HttpError(400, 'Release the number before removing it.');
      must(await db().from('phone_lines').delete().eq('id', String(b.id)));
      await log('phone.remove', line?.number || String(b.id));
      return { ok: true };
    }

    // ---------- Discover content ----------
    case 'content':
      return { content: must(await db().from('content').select('*').order('created_at', { ascending: false }).limit(500)) };
    case 'content-save': {
      const r = (b.row || {}) as Record<string, unknown>;
      const kind = String(r.kind);
      if (!['lesson', 'story', 'role', 'ad'].includes(kind)) throw new HttpError(400, 'Pick a type.');
      const title = clean(r.title, 200);
      if (!title) throw new HttpError(400, 'Add a title.');
      const row = {
        kind, title, summary: clean(r.summary, 2000), image_url: clean(r.image_url, 500), audio_url: clean(r.audio_url, 500),
        link: clean(r.link, 500), partner: clean(r.partner, 120), published: r.published !== false,
        meta: typeof r.meta === 'object' && r.meta ? r.meta : {},
      };
      const saved = r.id
        ? must(await db().from('content').update(row).eq('id', Number(r.id)).select('*').single())
        : must(await db().from('content').insert(row).select('*').single());
      await log(r.id ? 'content.update' : 'content.add', String(saved.id), { kind, title });
      return { row: saved };
    }
    case 'content-delete':
      must(await db().from('content').delete().eq('id', Number(b.id)));
      await log('content.delete', String(b.id));
      return { ok: true };
    case 'episodes':
      return { episodes: must(await db().from('episodes').select('*').eq('story_id', Number(b.story)).order('n')) };
    case 'episode-save': {
      const r = (b.row || {}) as Record<string, unknown>;
      const row = { story_id: Number(r.story_id), n: Math.max(1, Math.round(Number(r.n) || 1)), title: clean(r.title, 200), body: clean(r.body, 60000) };
      if (!row.title || !row.body) throw new HttpError(400, 'An episode needs a title and text.');
      const saved = r.id
        ? must(await db().from('episodes').update(row).eq('id', Number(r.id)).select('*').single())
        : must(await db().from('episodes').insert(row).select('*').single());
      await log('episode.save', String(saved.id), { story: row.story_id, n: row.n });
      return { row: saved };
    }
    case 'episode-delete':
      must(await db().from('episodes').delete().eq('id', Number(b.id)));
      await log('episode.delete', String(b.id));
      return { ok: true };

    // ---------- Coins ----------
    case 'coins': {
      const [ledger, orders] = await Promise.all([
        db().from('coins').select('id, owner, amount, reason, created_at').order('created_at', { ascending: false }).limit(60),
        db().from('coin_orders').select('reference, owner, coins, amount, status, created_at').order('created_at', { ascending: false }).limit(40),
      ]);
      const ids = [...new Set([...(ledger.data || []), ...(orders.data || [])].map((r) => r.owner))];
      const { data: names } = ids.length ? await db().from('profiles').select('id, name').in('id', ids) : { data: [] };
      const nameOf = Object.fromEntries((names || []).map((n) => [n.id, n.name]));
      return {
        ledger: (ledger.data || []).map((r) => ({ ...r, name: nameOf[r.owner] || '' })),
        orders: (orders.data || []).map((r) => ({ ...r, name: nameOf[r.owner] || '', naira: Math.round(r.amount / 100) })),
      };
    }
    case 'coins-adjust': {
      const id = String(b.user);
      const amount = Math.round(Number(b.amount) || 0);
      const reason = clean(b.reason, 120);
      if (!amount || Math.abs(amount) > 100000) throw new HttpError(400, 'Enter a number of coins, for example 100 or -50.');
      if (!reason) throw new HttpError(400, 'Add a short reason. The member sees it in their wallet.');
      must(await db().from('coins').insert({ owner: id, amount, reason }));
      await log('coins.adjust', id, { amount, reason });
      await notify(id, 'coins', amount > 0 ? `TSB added ${amount} coins: ${reason}` : `TSB removed ${-amount} coins: ${reason}`, '/me').catch(() => {});
      return { ok: true };
    }

    // ---------- Therapy ----------
    case 'therapy': {
      const [th, sessions, mail] = await Promise.all([
        db().from('therapists').select('*').order('name'),
        db().from('therapy_sessions').select('id, client, therapist, starts_at, minutes, status').gte('starts_at', daysAgo(1)).order('starts_at').limit(100),
        emails(),
      ]);
      const ids = [...new Set((sessions.data || []).map((s) => s.client))];
      const { data: names } = ids.length ? await db().from('profiles').select('id, name').in('id', ids) : { data: [] };
      const nameOf = Object.fromEntries((names || []).map((n) => [n.id, n.name]));
      const therapists = (must(th) || []).map((t) => ({ ...t, email: mail.get(t.id) || '' }));
      const tName = Object.fromEntries(therapists.map((t) => [t.id, t.name]));
      return {
        therapists,
        sessions: (sessions.data || []).map((s) => ({ ...s, client_name: nameOf[s.client] || '', therapist_name: tName[s.therapist] || '' })),
      };
    }
    case 'therapist-save': {
      const r = (b.row || {}) as Record<string, unknown>;
      const name = clean(r.name, 120);
      if (!name) throw new HttpError(400, 'Add the therapist’s name.');
      let id = r.id ? String(r.id) : '';
      if (!id) {
        const email = clean(r.email, 200).toLowerCase();
        if (!isEmail(email)) throw new HttpError(400, 'Add the email they’ll sign in with.');
        id = await ensureAccount(email, name);
        // A therapist needs a profile to sign in to the app and see their sessions.
        must(await db().from('profiles').upsert({ id, name }, { onConflict: 'id', ignoreDuplicates: true }));
      }
      const slots = Array.isArray(r.slots) ? (r.slots as { day: number; start: string }[])
        .filter((s) => s.day >= 1 && s.day <= 7 && /^\d\d:\d\d$/.test(s.start)).slice(0, 40) : [];
      must(await db().from('therapists').upsert({ id, name, credentials: clean(r.credentials, 200), bio: clean(r.bio, 1500), slots, active: r.active !== false }));
      must(await db().from('profiles').update({ is_therapist: r.active !== false }).eq('id', id));
      await log('therapist.save', id, { name, active: r.active !== false });
      return { ok: true };
    }

    // ---------- Community reports ----------
    case 'reports': {
      const { data: reps } = await db().from('reports').select('id, post_id, reply_id, created_at').is('resolved_at', null).order('created_at', { ascending: false }).limit(300);
      const postIds = [...new Set((reps || []).map((r) => r.post_id).filter(Boolean))];
      const replyIds = [...new Set((reps || []).map((r) => r.reply_id).filter(Boolean))];
      const [posts, replies] = await Promise.all([
        postIds.length ? db().from('posts').select('id, title, body, room, hidden, author, created_at').in('id', postIds) : { data: [] },
        replyIds.length ? db().from('replies').select('id, body, post_id, author, created_at').in('id', replyIds) : { data: [] },
      ]);
      const authors = [...new Set([...(posts.data || []), ...(replies.data || [])].map((x) => x.author))];
      const { data: names } = authors.length ? await db().from('profiles').select('id, name').in('id', authors) : { data: [] };
      const nameOf = Object.fromEntries((names || []).map((n) => [n.id, n.name]));
      const items = new Map<string, Record<string, unknown>>();
      for (const r of reps || []) {
        const key = r.reply_id ? `reply:${r.reply_id}` : `post:${r.post_id}`;
        const it = items.get(key);
        if (it) { it.count = Number(it.count) + 1; continue; }
        const x = r.reply_id ? (replies.data || []).find((y) => y.id === r.reply_id) : (posts.data || []).find((y) => y.id === r.post_id);
        if (!x) continue;
        items.set(key, {
          key, kind: r.reply_id ? 'reply' : 'post', id: x.id, count: 1, last: r.created_at,
          title: 'title' in x ? x.title : '', body: x.body, hidden: 'hidden' in x ? x.hidden : false,
          author: x.author, author_name: nameOf[x.author] || '',
        });
      }
      return { items: [...items.values()] };
    }
    case 'report-act': {
      const kind = b.kind === 'reply' ? 'reply' : 'post';
      const id = String(b.id);
      const act = String(b.act);
      const col = kind === 'reply' ? 'reply_id' : 'post_id';
      if (act === 'hide' && kind === 'post') must(await db().from('posts').update({ hidden: true }).eq('id', id));
      else if (act === 'remove') must(await db().from(kind === 'reply' ? 'replies' : 'posts').delete().eq('id', id));
      else if (act !== 'dismiss') throw new HttpError(400, 'Unknown action');
      if (act !== 'remove') must(await db().from('reports').update({ resolved_at: new Date().toISOString() }).eq(col, id));
      await log(`community.${act}`, `${kind}:${id}`);
      return { ok: true };
    }

    // ---------- Affiliates (kept on the website) ----------
    case 'affiliates':
      return await callWp('admin/affiliates', {});
    case 'payout': {
      const amount = Math.round(Number(b.amount) || 0);
      if (amount <= 0) throw new HttpError(400, 'Enter the amount you paid.');
      const r = await callWp('admin/payout', { user: Number(b.user), amount });
      await log('affiliate.payout', String(b.user), { amount });
      return r;
    }

    // ---------- Team (owner only) ----------
    case 'team': {
      const { data } = await db().from('team').select('*').order('created_at');
      return { owner: env.ownerEmail, team: data || [], roles: ROLES };
    }
    case 'team-add': {
      const email = clean(b.email, 200).toLowerCase();
      const role = String(b.role) as (typeof TEAM_ROLES)[number];
      const name = clean(b.name, 120);
      if (!isEmail(email)) throw new HttpError(400, 'Enter their email address.');
      if (!TEAM_ROLES.includes(role)) throw new HttpError(400, 'Pick a role.');
      if (email === env.ownerEmail) throw new HttpError(400, 'That’s the owner’s email.');
      await ensureAccount(email, name);
      must(await db().from('team').upsert({ email, role, name, added_by: me.email }));
      await log('team.add', email, { role });
      await send({
        to: email,
        subject: 'You’ve been added to the TSB team',
        text: `Hello${name ? ' ' + name : ''},\n\nYou now have ${role} access to TSB Admin.\n\nOpen ${env.appUrl}/admin and sign in with this email address. We’ll email you a 6-digit code.\n\nTSB Card`,
      }).catch((e) => console.error('team mail', e));
      return { ok: true };
    }
    case 'team-remove': {
      const email = clean(b.email, 200).toLowerCase();
      must(await db().from('team').delete().eq('email', email));
      await log('team.remove', email);
      return { ok: true };
    }
    case 'log':
      return { log: must(await db().from('admin_log').select('*').order('created_at', { ascending: false }).limit(150)) };
  }
  throw new HttpError(400, 'Unknown action');
});
