// One small data layer. With Supabase keys it talks to Supabase (rows are protected by RLS);
// without them the app runs on Bello's demo data so it can be previewed before set-up.
import { createClient, type Session, type SupabaseClient } from '@supabase/supabase-js';
import { DEMO_ID, demoStore, demoCatalog, demoStories } from './demo';
import { demoAdmin } from './demoAdmin';
import type { Catalog, Story } from './types';
import { COIN_DEFAULTS as R } from './economy';
import { phoneSettings, phoneStats } from './phone';
import type { Call } from './types';

const url = import.meta.env.VITE_SUPABASE_URL as string | undefined;
const key = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined;
export const DEMO = !url || !key;
export const WP_URL = ((import.meta.env.VITE_WP_URL as string) || 'https://tsbcard.ng').replace(/\/$/, '');
export const WHATSAPP = (import.meta.env.VITE_WHATSAPP as string) || '+2349039498519';

export const sb: SupabaseClient | null = DEMO ? null : createClient(url!, key!, { auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true } });

type Row = Record<string, unknown>;
type Query = { eq?: Row; order?: [string, boolean?]; limit?: number; gte?: [string, string]; select?: string };

let demoSignedIn = (() => { try { return localStorage.getItem('tsb-demo') !== 'out'; } catch { return true; } })();
const uid = () => Math.random().toString(36).slice(2, 10);
const matches = (r: Row, q: Query) =>
  Object.entries(q.eq || {}).every(([k, v]) => r[k] === v) && (!q.gte || String(r[q.gte[0]] ?? '') >= q.gte[1]);

export const db = {
  async list<T>(table: string, q: Query = {}): Promise<T[]> {
    if (DEMO) {
      let rows = (demoStore[table] || []).filter((r) => matches(r, q));
      if (q.order) {
        const [col, asc] = q.order;
        rows = [...rows].sort((a, b) => (String(a[col]) < String(b[col]) ? -1 : 1) * (asc ? 1 : -1));
      }
      return structuredClone(rows.slice(0, q.limit ?? 1000)) as T[];
    }
    let s = sb!.from(table).select(q.select || '*');
    for (const [k, v] of Object.entries(q.eq || {})) s = s.eq(k, v as string);
    if (q.gte) s = s.gte(q.gte[0], q.gte[1]);
    if (q.order) s = s.order(q.order[0], { ascending: !!q.order[1] });
    if (q.limit) s = s.limit(q.limit);
    const { data, error } = await s;
    if (error) throw new Error(error.message);
    return (data || []) as T[];
  },

  async one<T>(table: string, eq: Row): Promise<T | null> {
    return (await db.list<T>(table, { eq, limit: 1 }))[0] ?? null;
  },

  async insert<T>(table: string, row: Row): Promise<T> {
    if (DEMO) {
      const full = { id: uid(), owner: DEMO_ID, created_at: new Date().toISOString(), ...row };
      if (table === 'posts') {
        const me = demoStore.profiles[0];
        demoStore.community_posts.unshift({ ...full, author_name: row.as_pseudonym ? me.pseudonym : me.name, author_tier: me.tier, mine: true, reply_count: 0, saved: false });
      } else if (table === 'replies') {
        const me = demoStore.profiles[0];
        demoStore.community_replies.push({ ...full, author_name: row.as_pseudonym ? me.pseudonym : me.name, author_tier: me.tier, mine: true });
      } else (demoStore[table] ||= []).unshift(full);
      return structuredClone(full) as T;
    }
    // Community tables only give back ids; reports and saved posts give back nothing.
    if (['reports', 'saved_posts'].includes(table)) {
      const { error } = await sb!.from(table).insert(row);
      if (error) throw new Error(friendly(error.message));
      return row as T;
    }
    const { data, error } = await sb!.from(table).insert(row).select(['posts', 'replies'].includes(table) ? 'id' : '*').single();
    if (error) throw new Error(friendly(error.message));
    return data as T;
  },

  async update(table: string, eq: Row, patch: Row) {
    if (DEMO) {
      (demoStore[table] || []).filter((r) => matches(r, { eq })).forEach((r) => Object.assign(r, patch));
      return;
    }
    let s = sb!.from(table).update(patch);
    for (const [k, v] of Object.entries(eq)) s = s.eq(k, v as string);
    const { error } = await s;
    if (error) throw new Error(friendly(error.message));
  },

  async upsert(table: string, row: Row) {
    if (DEMO) {
      const keys = ({ moods: ['owner', 'day'], push_subs: ['endpoint'] } as Record<string, string[]>)[table] || ['owner' in row ? 'owner' : 'id'];
      row = { owner: DEMO_ID, ...row };
      const found = (demoStore[table] || []).find((r) => keys.every((k) => r[k] === row[k]));
      if (found) Object.assign(found, row); else (demoStore[table] ||= []).push(row);
      return;
    }
    const { error } = await sb!.from(table).upsert(row);
    if (error) throw new Error(friendly(error.message));
  },

  async remove(table: string, eq: Row) {
    if (DEMO) {
      demoStore[table] = (demoStore[table] || []).filter((r) => !matches(r, { eq }));
      return;
    }
    let s = sb!.from(table).delete();
    for (const [k, v] of Object.entries(eq)) s = s.eq(k, v as string);
    const { error } = await s;
    if (error) throw new Error(friendly(error.message));
  },

  async rpc<T>(fn: string, args?: Row): Promise<T> {
    if (DEMO) {
      if (fn === 'read_episode') {
        const ep = demoStore.episodes.find((e) => e.id === args?.ep) as { id: number; n: number; body: string } | undefined;
        if (!ep) throw new Error('Episode not found');
        const price = demoStore.profiles[0].tier === 'premium' ? R.episode_price_premium : R.episode_price_pro;
        if (ep.n > R.free_episodes && !demoStore.unlocks.some((u) => u.episode_id === ep.id)) {
          const bal = demoStore.coins.reduce((s, c) => s + Number(c.amount), 0);
          if (bal < price) throw new Error(`You need ${price} coins to unlock this episode`);
          demoStore.coins.unshift({ id: Date.now(), owner: DEMO_ID, amount: -price, reason: 'Story episode', created_at: new Date().toISOString() });
          demoStore.unlocks.push({ owner: DEMO_ID, episode_id: ep.id });
        }
        return ep.body as T;
      }
      if (fn === 'claim_daily') {
        const me = demoStore.profiles[0] as { last_claim: string; tier: string; streak: number };
        const today = new Date().toISOString().slice(0, 10);
        if (me.last_claim === today) return 0 as T;
        const amt = me.tier === 'premium' ? R.daily_premium : R.daily_pro;
        me.last_claim = today; me.streak += 1;
        demoStore.coins.unshift({ id: Date.now(), owner: DEMO_ID, amount: amt, reason: 'Daily streak', created_at: new Date().toISOString() });
        return amt as T;
      }
      if (fn === 'buy_phone_analytics') {
        const line = demoStore.phone_lines[0] as { analytics_until: string } | undefined;
        if (!line) throw new Error('You don’t have a business number yet');
        const bal = demoStore.coins.reduce((s, c) => s + Number(c.amount), 0);
        if (bal < R.phone_analytics_coins) throw new Error(`You need ${R.phone_analytics_coins} coins for 30 more days of Smart Analytics`);
        demoStore.coins.unshift({ id: Date.now(), owner: DEMO_ID, amount: -R.phone_analytics_coins, reason: 'Smart Analytics, 30 days', created_at: new Date().toISOString() });
        line.analytics_until = new Date(Math.max(Date.now(), Date.parse(line.analytics_until || '')) + 30 * 864e5).toISOString();
        return line.analytics_until as T;
      }
      return null as T;
    }
    const { data, error } = await sb!.rpc(fn, args);
    if (error) throw new Error(friendly(error.message));
    return data as T;
  },
};

function friendly(m: string) {
  if (/JWT|session/i.test(m)) return 'Please sign in again.';
  return m.replace(/^.*?:\s*/, '') || 'Something went wrong. Please try again.';
}

/** Calls to our Vercel functions. */
export async function server<T = Record<string, unknown>>(path: string, body: Row): Promise<T> {
  if (DEMO) return demoServer(path, body) as T;
  const token = (await sb!.auth.getSession()).data.session?.access_token;
  const r = await fetch(`/api/${path}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
    body: JSON.stringify(body),
  });
  const data = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(data.error || 'Something went wrong. Please try again.');
  return data as T;
}

async function demoServer(path: string, b: Row): Promise<unknown> {
  await new Promise((r) => setTimeout(r, 450));
  if (path === 'admin') return demoAdmin(b);
  if (path === 'phone') {
    const line = demoStore.phone_lines[0] as { id: string; settings: Record<string, unknown>; analytics_until: string | null; insights: unknown } | undefined;
    if (!line) throw new Error('You don’t have a business number yet. TSB assigns one to every Premium member.');
    if (b.a === 'save') { line.settings = b.settings as Record<string, unknown>; return { settings: line.settings }; }
    if (b.a === 'play') throw new Error('Demo: recordings play once your line is live.');
    if (b.a === 'callback') return { ringing: '+2349039498519' };
    if (b.a === 'analytics') {
      const price = { coins: R.phone_analytics_coins, days: R.phone_analytics_days };
      const stats = phoneStats(demoStore.calls as Call[], phoneSettings(line.settings), { '+2348031234501': 'Chidi Obi', '+2347062345603': 'Amara Mensah' });
      const open = !!line.analytics_until && Date.parse(line.analytics_until) > Date.now();
      if (!open) return { open, until: line.analytics_until, price, teaser: { total: stats.total, callBack: stats.callBack.length, advice: stats.advice.length } };
      return { open, until: line.analytics_until, price, stats, insights: line.insights, ai: true };
    }
    return { ok: true };
  }
  if (path === 'activate' && b.step === 'scan') return { tier: demoStore.profiles[0].tier, size: 50, finish: 'black', layout: 'horizontal', printed: { name: 'Bello Habeeb Adeshina', title: 'Digital Solutions Partner', org: 'The Shina Bello', city: 'Abuja' }, card_no: 42, claimed: false };
  if (path === 'activate') {
    if (String(b.code).length !== 8) throw new Error('The code has 8 characters. Check the inside of your packaging.');
    demoSignIn();
    return { email: 'bello.habeeb@gmail.com', token_hash: 'demo', first: true };
  }
  if (path === 'me' && b.a === 'order') return { url: `${WP_URL}/order/?demo=1`, order: 'demo' };
  if (path === 'coins?a=bundles') return { on: false, bundles: [1, 2, 3, 4].map((n) => ({ id: `b${n}`, coins: R[`bundle_${n}_coins` as keyof typeof R], naira: R[`bundle_${n}_naira` as keyof typeof R], ...(n === 2 ? { popular: true } : {}) })) };
  if (path.startsWith('coins')) throw new Error('Demo: payment opens Paystack once the app is live.');
  if (path.startsWith('google')) throw new Error('Demo: Google opens once the app is live.');
  if (path === 'me' && b.a === 'event-message') return { sent: demoStore.rsvps.filter((r) => r.event_id === b.event && r.answer !== 'no' && r.email).length };
  if (path === 'me' && b.a === 'exchange') return { name: 'Tobi Salami', role: 'Board advisor', tier: 'pro' };
  if (path.startsWith('mail')) {
    if (b.a === 'send' || path.includes('send')) demoStore.messages.unshift({ id: uid(), owner: DEMO_ID, direction: 'out', from_name: 'Bello Habeeb Adeshina', from_email: 'bello@tsbcard.ng', to_email: b.to, subject: b.subject, body: b.body, source: 'mail', contact_id: b.contact_id || null, read_at: new Date().toISOString(), created_at: new Date().toISOString() });
    return { ok: true, address: b.address };
  }
  return { ok: true };
}

// ---------- Auth ----------
export const auth = {
  async session(): Promise<Session | null | 'demo'> {
    if (DEMO) return demoSignedIn ? 'demo' : null;
    return (await sb!.auth.getSession()).data.session;
  },
  onChange(cb: () => void) {
    if (DEMO) { demoListeners.add(cb); return () => demoListeners.delete(cb); }
    const { data } = sb!.auth.onAuthStateChange(() => cb());
    return () => data.subscription.unsubscribe();
  },
  async withTokenHash(token_hash: string) {
    if (DEMO) return demoSignIn();
    const { error } = await sb!.auth.verifyOtp({ token_hash, type: 'magiclink' });
    if (error) throw new Error('Could not sign you in. Please try again.');
  },
  async sendCode(email: string) {
    if (DEMO) return;
    const { error } = await sb!.auth.signInWithOtp({ email, options: { shouldCreateUser: false, emailRedirectTo: location.origin } });
    if (error) throw new Error(/not found|signups/i.test(error.message) ? 'That email isn’t on a TSB account. Use your card and code instead.' : error.message);
  },
  async verifyCode(email: string, token: string) {
    if (DEMO) return demoSignIn();
    const { error } = await sb!.auth.verifyOtp({ email, token, type: 'email' });
    if (error) throw new Error('That code didn’t work. Check it, or ask for a new one.');
  },
  async signOut() {
    if (DEMO) { demoSignedIn = false; try { localStorage.setItem('tsb-demo', 'out'); } catch { /* private mode */ } demoListeners.forEach((f) => f()); return; }
    await sb!.auth.signOut();
  },
};
const demoListeners = new Set<() => void>();
function demoSignIn() {
  demoSignedIn = true;
  try { localStorage.removeItem('tsb-demo'); } catch { /* private mode */ }
  demoListeners.forEach((f) => f());
}

// ---------- From the website ----------
let catalogCache: Catalog | null = null;
export async function catalog(): Promise<Catalog | null> {
  if (catalogCache) return catalogCache;
  try {
    const r = await fetch(DEMO ? `${WP_URL}/wp-json/tsb/v1/catalog` : '/api/site?a=catalog');
    if (r.ok) return (catalogCache = await r.json());
  } catch { /* offline or site not live yet */ }
  return DEMO ? demoCatalog : null;
}

export async function stories(): Promise<Story[]> {
  try {
    const r = await fetch(DEMO ? `${WP_URL}/wp-json/wp/v2/posts?per_page=20&_embed=1` : '/api/site?a=posts');
    if (r.ok) {
      const data = await r.json();
      return DEMO ? data.map(mapWp) : data;
    }
  } catch { /* fall through */ }
  return DEMO ? demoStories : [];
}

export async function story(id: number): Promise<Story | null> {
  const local = demoStories.find((s) => s.id === id);
  try {
    const r = await fetch(DEMO ? `${WP_URL}/wp-json/wp/v2/posts/${id}?_embed=1` : `/api/site?a=post&id=${id}`);
    if (r.ok) { const d = await r.json(); return DEMO ? mapWp(d, true) : d; }
  } catch { /* fall through */ }
  return DEMO ? local ?? null : null;
}

// Same mapping as server/wp.ts, for demo mode talking to the site directly.
function mapWp(p: { id: number; date: string; link: string; title: { rendered: string }; excerpt: { rendered: string }; content?: { rendered: string }; _embedded?: { 'wp:featuredmedia'?: { source_url?: string }[]; 'wp:term'?: { name: string; slug: string }[][] } }, full = false): Story {
  const t = (h: string) => { const d = document.createElement('div'); d.innerHTML = h; return (d.textContent || '').trim(); };
  const terms = p._embedded?.['wp:term']?.[0] || [];
  return {
    id: p.id, date: p.date, link: p.link, title: t(p.title.rendered), excerpt: t(p.excerpt.rendered),
    image: p._embedded?.['wp:featuredmedia']?.[0]?.source_url || '', category: terms[0]?.name || 'Briefing',
    corner: terms.some((x) => x.slug === 'corner'), minutes: Math.max(1, Math.round(t(p.content?.rendered || p.excerpt.rendered).split(/\s+/).length / 220)),
    html: full ? p.content?.rendered : undefined,
  };
}
