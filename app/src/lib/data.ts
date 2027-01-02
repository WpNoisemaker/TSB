// One small data layer. With Supabase keys it talks to Supabase (rows are protected by RLS);
// without them the app runs on Bello's demo data so it can be previewed before set-up.
import { createClient, type Session, type SupabaseClient } from '@supabase/supabase-js';
import { DEMO_ID, demoStore, demoCatalog, demoStories } from './demo';
import { demoAdmin } from './demoAdmin';
import credits from './storyCredits.json';
import type { Catalog, Content, News, NewsStory, Story, Video } from './types';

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
      const keys = ({ moods: ['owner', 'day'], content_likes: ['owner', 'content_id'], content_saves: ['owner', 'content_id'], push_subs: ['endpoint'] } as Record<string, string[]>)[table] || ['owner' in row ? 'owner' : 'id'];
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
        if (ep.n > 2 && !demoStore.unlocks.some((u) => u.episode_id === ep.id)) {
          const bal = demoStore.coins.reduce((s, c) => s + Number(c.amount), 0);
          if (bal < 20) throw new Error('You need 20 coins to unlock this episode');
          demoStore.coins.unshift({ id: Date.now(), owner: DEMO_ID, amount: -20, reason: 'Story episode', created_at: new Date().toISOString() });
          demoStore.unlocks.push({ owner: DEMO_ID, episode_id: ep.id });
        }
        return ep.body as T;
      }
      if (fn === 'claim_daily') {
        const me = demoStore.profiles[0] as { last_claim: string; tier: string; streak: number };
        const today = new Date().toISOString().slice(0, 10);
        if (me.last_claim === today) return 0 as T;
        const amt = me.tier === 'premium' ? 20 : 10;
        me.last_claim = today; me.streak += 1;
        demoStore.coins.unshift({ id: Date.now(), owner: DEMO_ID, amount: amt, reason: 'Daily streak', created_at: new Date().toISOString() });
        return amt as T;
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
  if (path === 'activate' && b.step === 'scan') return { tier: demoStore.profiles[0].tier, size: 50, finish: 'black', layout: 'horizontal', printed: { name: 'Bello Habeeb Adeshina', title: 'Digital Solutions Partner', org: 'The Shina Bello', city: 'Abuja' }, card_no: 42, claimed: false };
  if (path === 'activate') {
    if (String(b.code).length !== 8) throw new Error('The code has 8 characters. Check the inside of your packaging.');
    demoSignIn();
    return { email: 'bello.habeeb@gmail.com', token_hash: 'demo', first: true };
  }
  if (path === 'me' && b.a === 'therapists') return { therapists: demoStore.therapists.filter((t) => t.active !== false), off: demoStore.therapists.filter((t) => t.active === false).length };
  if (path === 'me' && b.a === 'order') return { url: `${WP_URL}/order/?demo=1`, order: 'demo' };
  if (path === 'coins?a=bundles') return { on: false, bundles: [{ id: 'b1', coins: 200, naira: 1000 }, { id: 'b2', coins: 1100, naira: 5000, popular: true }, { id: 'b3', coins: 2400, naira: 10000 }, { id: 'b4', coins: 5000, naira: 20000 }] };
  if (path.startsWith('coins')) throw new Error('Demo: payment opens Paystack once the app is live.');
  if (path.startsWith('google')) throw new Error('Demo: Google opens once the app is live.');
  if (path === 'me' && b.a === 'event-message') return { sent: demoStore.rsvps.filter((r) => r.event_id === b.event && r.answer !== 'no' && r.email).length };
  if (path === 'me' && b.a === 'exchange') return { name: 'Tobi Salami', role: 'Board advisor', tier: 'pro' };
  if (path === 'mail?a=mailbox') {
    const address = String(b.address || '');
    if (b.step === 'ways') return { gmail: true };
    if (b.step === 'find') return { way: /@gmail\./i.test(address) ? 'google' : /@(outlook|hotmail|yahoo|icloud)\./i.test(address) ? 'code' : 'password' };
    if (b.step === 'code') return { ticket: 'demo' };
    Object.assign(demoStore.profiles[0], { mailbox: b.remove ? null : { address, host: b.step === 'password' ? 'demo' : undefined } });
    return { ok: true };
  }
  if (path.startsWith('mail')) {
    if (b.a === 'send' || path.includes('send')) demoStore.messages.unshift({ id: uid(), owner: DEMO_ID, direction: 'out', from_name: 'Bello Habeeb Adeshina', from_email: 'bello@tsbcard.ng', to_email: b.to, subject: b.subject, body: b.body, source: 'mail', contact_id: b.contact_id || null, read_at: new Date().toISOString(), created_at: new Date().toISOString() });
    return { ok: true, address: b.address };
  }
  return { ok: true };
}

// ---------- Auth ----------
// Read once at start, and take it out of the address bar and history straight away.
let linkToken = new URLSearchParams(location.hash.slice(1)).get('signin') || '';
if (linkToken) history.replaceState(history.state, '', location.pathname + location.search);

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
  /** Opened from the sign-in email (…/#signin=token): swap the one-time token for a session. Returns an error to show, or ''. */
  async fromLink(): Promise<string> {
    const token_hash = linkToken;
    linkToken = '';
    if (DEMO || !token_hash) return '';
    const { error } = await sb!.auth.verifyOtp({ token_hash, type: 'email' });
    return error ? 'That sign-in link has expired or was already used. Ask for a new one.' : '';
  },
  async sendCode(email: string, admin = false) {
    if (DEMO) return;
    // Our own branded email. Until the app has a mail service, Supabase sends its plain one.
    if ((await server<{ sent: boolean }>('mail?a=signin', { email, admin })).sent) return;
    const { error } = await sb!.auth.signInWithOtp({ email, options: { shouldCreateUser: false, emailRedirectTo: location.origin + (admin ? '/admin' : '/') } });
    if (error) throw new Error(/not found|signups/i.test(error.message) ? 'That email isn’t on a TSB account. Use your card and code instead.' : error.message);
  },
  async verifyCode(email: string, token: string) {
    if (DEMO) return demoSignIn();
    const { error } = await sb!.auth.verifyOtp({ email, token, type: 'email' });
    if (error) throw new Error('That code didn’t work. Check it, or ask for a new one.');
  },
  async signInWithPassword(email: string, password: string) {
    if (DEMO) return demoSignIn();
    const { error } = await sb!.auth.signInWithPassword({ email, password });
    if (error) throw new Error('That email or password didn’t work.');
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

/** Business stories, newest first, with like counts and whether this member liked or saved each one. */
/** The videos that ship with the app in public/stories: their length and credits, and ?4 so phones drop older copies. Raise it when a file there changes. */
const shipped = (v: Video): Video => {
  const own = (credits as Record<string, Pick<Video, 'credits' | 'excerpts' | 'footage'> & { seconds: number }>)[/^(?:https:\/\/[^/]+)?\/stories\/([\w-]+)\.mp4$/.exec(v.video_url)?.[1] || ''];
  return own ? { ...v, video_url: `${v.video_url}?4`, image_url: v.image_url.replace(/^((?:https:\/\/[^/]+)?\/stories\/[\w-]+\.jpg)$/, '$1?4'), meta: { ...v.meta, seconds: own.seconds }, credits: own.credits, excerpts: own.excerpts, footage: own.footage } : v;
};
export async function videos(): Promise<Video[]> {
  if (!DEMO) return (await db.list<Video>('video_feed', { order: ['created_at', false], limit: 200 })).map(shipped);
  const has = (table: string, id: number) => (demoStore[table] || []).some((r) => r.content_id === id);
  return (await db.list<Content & { likes?: number }>('content', { eq: { kind: 'video' }, order: ['created_at', false] }))
    .filter((c) => c.video_url && (c as { published?: boolean }).published !== false)
    .map((c) => ({ id: c.id, title: c.title, summary: c.summary, image_url: c.image_url, video_url: c.video_url!, link: c.link, meta: c.meta, created_at: c.created_at, likes: has('content_likes', c.id) ? 1 : 0, liked: has('content_likes', c.id), saved: has('content_saves', c.id) })).map(shipped);
}
export const mark = (table: 'content_likes' | 'content_saves', content_id: number, on: boolean) =>
  on ? db.upsert(table, { content_id }) : db.remove(table, { content_id });

/** News the team posted by hand. Newest first. */
const newsPosts = async () => (await db.list<Content>('content', { eq: { kind: 'news' }, order: ['created_at', false], limit: 30 })).filter((c) => c.published !== false);
const asStory = (c: Content): NewsStory => ({ id: `tsb-${c.id}`, source: c.partner || 'TSB', title: c.title, link: c.link, date: c.created_at, summary: c.summary, image: c.image_url, topics: c.meta.topic ? [c.meta.topic] : [], more: [], post: c.body ? c.id : undefined });

/** Headlines fetched from top sources. Kept for five minutes so moving around the app doesn't refetch. */
let newsCache: { at: number; data: News } | null = null;
async function headlines(fresh: boolean): Promise<News> {
  if (!fresh && newsCache && Date.now() - newsCache.at < 300000) return newsCache.data;
  let data: News;
  if (DEMO) data = (await import('./demoNews.json')).default; // real headlines, saved when this was built
  else {
    const r = await fetch('/api/site?a=news');
    const body = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error(body.error || 'Business news is unavailable right now. Try again in a few minutes.');
    data = body;
  }
  newsCache = { at: Date.now(), data };
  return data;
}
/** Business news: pinned posts, then the team's posts from the last day, then fetched headlines, then older posts. Either half works without the other. */
export async function news(fresh = false): Promise<News> {
  const [auto, mine] = await Promise.allSettled([headlines(fresh), newsPosts()]);
  const posts = mine.status === 'fulfilled' ? mine.value : [];
  if (auto.status === 'rejected' && !posts.length) throw auto.reason;
  const got = auto.status === 'fulfilled' ? auto.value : { updated: new Date().toISOString(), sources: [], stories: [] };
  const today = (c: Content) => Date.now() - Date.parse(c.created_at) < 864e5;
  const pinned = posts.filter((c) => c.meta.pin), rest = posts.filter((c) => !c.meta.pin);
  return { ...got, stories: [...[...pinned, ...rest.filter(today)].map(asStory), ...got.stories, ...rest.filter((c) => !today(c)).map(asStory)] };
}
export const newsPost = (id: number) => db.one<Content>('content', { id, kind: 'news' });

/** Team only: send a video or picture straight to storage with a one-time link, reporting progress from 0 to 1. */
export async function uploadStoryFile(file: Blob, onProgress: (p: number) => void = () => {}): Promise<string> {
  if (DEMO) { onProgress(1); return URL.createObjectURL(file); }
  const { upload, url: publicUrl } = await server<{ upload: string; url: string }>('admin', { a: 'video-upload', type: file.type });
  const form = new FormData();
  form.append('cacheControl', '31536000');
  form.append('', file);
  await new Promise<void>((ok, fail) => {
    const x = new XMLHttpRequest();
    x.open('PUT', upload);
    x.setRequestHeader('apikey', key!);
    x.upload.onprogress = (e) => e.lengthComputable && onProgress(e.loaded / e.total);
    x.onload = () => (x.status < 300 ? ok() : fail(new Error('The upload didn’t finish. Try again.')));
    x.onerror = () => fail(new Error('The upload stopped. Check your connection and try again.'));
    x.send(form);
  });
  return publicUrl;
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
