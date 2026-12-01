// H4–H6: Community. Six rooms, post as yourself or a pseudonym, upvotes, replies,
// reporting and author blocking; Premium gets a badge either way and saved posts.
import { useMemo, useState, type MouseEvent, type ReactNode } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { db } from '../lib/data';
import type { Post, Reply } from '../lib/types';
import { ago } from '../lib/format';
import { Bar, Empty, ErrorNote, Field, Sheet, Skeleton, useAction, useApp, useLoad } from '../ui/kit';
import './community.css';

export const ROOMS = ['Leadership', 'Mental Health', 'Work-Life', 'Scaling', 'Hiring', 'General'];
/** What a rewarded post earns (set in supabase/schema.sql, reward_post). Up to three a day. */
export const POST_REWARD = '+5 coins';

// The design's own line icons (TSBIcon), stroke 1.6.
const ICONS: Record<string, string[]> = {
  shield: ['M12 3l7 3v6c0 4.5-3 7.5-7 9-4-1.5-7-4.5-7-9V6z'],
  upvote: ['M12 5l7 8h-4v6H9v-6H5z'],
  chat: ['M4 5h16v11H9l-5 4z'],
  bookmark: ['M6 3h12v18l-6-4-6 4z'],
  flag: ['M5 21V4M5 4h11l-2 4 2 4H5'],
  search: ['M11 4.5a6.5 6.5 0 1 0 0 13 6.5 6.5 0 0 0 0-13z', 'M20 20l-4.3-4.3'],
  close: ['M6 6l12 12M18 6L6 18'],
};
function I({ n, s = 15, filled }: { n: string; s?: number; filled?: boolean }) {
  return (
    <svg width={s} height={s} viewBox="0 0 24 24" fill={filled ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth={1.6} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" style={{ display: 'block', flex: 'none' }}>
      {ICONS[n].map((d) => <path key={d} d={d} />)}
    </svg>
  );
}

export function PremiumBadge() {
  return <span className="cm-badge"><i />PREMIUM</span>;
}
function TsbBadge() {
  return <span className="cm-badge cm-badge--tsb">OFFICIAL</span>;
}

/** Post as: name or pseudonym. Remembered on this phone; anonymous by default. */
function usePostAs() {
  const [anon, set] = useState(() => { try { return localStorage.getItem('tsb-post-as') !== 'name'; } catch { return true; } });
  const setAnon = (a: boolean) => { set(a); try { localStorage.setItem('tsb-post-as', a ? 'anon' : 'name'); } catch { /* private mode */ } };
  return [anon, setAnon] as const;
}

function PostAs({ anon, setAnon }: { anon: boolean; setAnon: (a: boolean) => void }) {
  const { me, tier } = useApp();
  const prem = tier === 'premium';
  const note = prem
    ? (anon ? 'Anonymous: your name stays hidden, but your Premium badge still shows.' : 'Posting under your own name, with your Premium badge.')
    : (anon ? 'Anonymous: nobody sees your name or your card.' : 'Posting under your own name.');
  return (
    <div className="cm-as">
      <div className="cm-as__h"><span><I n="shield" />POST AS</span>{prem && <PremiumBadge />}</div>
      <div className="cm-as__seg" role="radiogroup" aria-label="Post as">
        <button type="button" role="radio" aria-checked={!anon} onClick={() => setAnon(false)}>{me.name || 'Your name'}</button>
        <button type="button" role="radio" aria-checked={anon} onClick={() => setAnon(true)}>{me.pseudonym || 'Pseudonym'}</button>
      </div>
      <p className="cm-as__note">{note}</p>
    </div>
  );
}

const roomOf = (r: string) => ROOMS.find((x) => x.toLowerCase() === r.toLowerCase()) || r;

export default function Community() {
  const { pathname } = useLocation();
  if (pathname === '/community/new') return <NewPost />;
  if (pathname === '/community/saved') return <Saved />;
  if (pathname.startsWith('/community/')) return <PostView />;
  return <Feed />;
}

/** Shared state for upvoting, saving, reporting and blocking a list of posts. */
function usePostActions(posts: Post[] | null, setPosts: (p: Post[]) => void, reload: () => void) {
  const { tier, toast } = useApp();
  const [menu, setMenu] = useState<Post | null>(null);
  const patch = (id: string, f: Partial<Post>) => posts && setPosts(posts.map((p) => (p.id === id ? { ...p, ...f } : p)));
  const stop = (e: MouseEvent) => { e.preventDefault(); e.stopPropagation(); };
  return {
    menu, setMenu,
    vote: async (e: MouseEvent, p: Post) => {
      stop(e);
      patch(p.id, { voted: !p.voted, vote_count: p.vote_count + (p.voted ? -1 : 1) });
      try { const n = await db.rpc<number>('toggle_vote', { post: p.id }); if (typeof n === 'number') patch(p.id, { voted: !p.voted, vote_count: n }); }
      catch (err) { patch(p.id, { voted: p.voted, vote_count: p.vote_count }); toast((err as Error).message); }
    },
    save: async (e: MouseEvent, p: Post) => {
      stop(e);
      if (tier !== 'premium') return toast('Saved posts come with TSB Premium.');
      patch(p.id, { saved: !p.saved });
      try {
        if (p.saved) await db.remove('saved_posts', { post_id: p.id }); else await db.insert('saved_posts', { post_id: p.id });
        toast(p.saved ? 'Removed from saved.' : 'Saved. Only you can see this; authors are never told.');
      } catch (err) { patch(p.id, { saved: p.saved }); toast((err as Error).message); }
    },
    flag: (e: MouseEvent, p: Post) => { stop(e); setMenu(p); },
    sheet: (
      <Sheet open={!!menu} onClose={() => setMenu(null)} label="Report or block">
        {menu && <ReportSheet p={menu} done={(blocked) => { setMenu(null); if (blocked) reload(); }} />}
      </Sheet>
    ),
  };
}

function ReportSheet({ p, done }: { p: Post; done: (blocked: boolean) => void }) {
  const { toast } = useApp();
  const { busy, err, run } = useAction();
  return (
    <div className="stack">
      <p className="h3">{p.title}</p>
      <p className="small">Moderators look at every report. Blocking hides this author’s posts and replies from you. They’re never told.</p>
      <button className="btn btn--block" disabled={busy || p.mine} onClick={() => run(async () => { await db.insert('reports', { post_id: p.id }); toast('Reported. A moderator will look at it.'); done(false); })}>Report this post</button>
      {!p.official && !p.mine && <button className="btn btn--fill btn--block" disabled={busy} onClick={() => run(async () => { await db.rpc('block_author', { post: p.id }); toast('Blocked. You won’t see their posts or replies.'); done(true); })}>Block {p.author_name}</button>}
      {err && <p className="err">{err}</p>}
    </div>
  );
}

function Thread({ p, act }: { p: Post; act: ReturnType<typeof usePostActions> }) {
  const { tier } = useApp();
  return (
    <Link to={`/community/${p.id}`} className="cm-th">
      <div className="cm-th__meta">
        <b>{p.author_name}{p.mine ? ' (you)' : ''}</b>
        {p.official ? <TsbBadge /> : p.author_tier === 'premium' && <PremiumBadge />}
        <span>{roomOf(p.room)} · {ago(p.created_at)}</span>
      </div>
      <span className="cm-th__t">{p.title}</span>
      {p.body && <span className="cm-th__x">{p.body}</span>}
      <div className="cm-th__acts">
        <button type="button" className={p.voted ? 'on' : ''} aria-pressed={p.voted} aria-label={`Upvote, ${p.vote_count}`} onClick={(e) => act.vote(e, p)}><I n="upvote" filled={p.voted} />{p.vote_count}</button>
        <span className="cm-th__r"><I n="chat" />{p.reply_count}</span>
        <span style={{ flex: 1 }} />
        {tier === 'premium' && <button type="button" aria-pressed={p.saved} aria-label={p.saved ? 'Unsave' : 'Save'} onClick={(e) => act.save(e, p)}><I n="bookmark" s={16} filled={p.saved} /></button>}
        <button type="button" className="cm-th__flag" aria-label="Report or block" onClick={(e) => act.flag(e, p)}><I n="flag" /></button>
      </div>
    </Link>
  );
}

function Feed() {
  const { tier } = useApp();
  const prem = tier === 'premium';
  const nav = useNavigate();
  const [anon, setAnon] = usePostAs();
  const [room, setRoom] = useState('All');
  const [sort, setSort] = useState<'latest' | 'top'>('latest');
  const [q, setQ] = useState<string | null>(null);
  const { data, error, reload, setData } = useLoad(() => db.list<Post>('community_posts', { order: ['created_at', false], limit: 300 }));
  const act = usePostActions(data, setData, reload);
  const list = useMemo(() => {
    const needle = (q || '').trim().toLowerCase();
    const l = (data || []).filter((p) => (room === 'All' || roomOf(p.room) === room) && (!needle || `${p.title} ${p.body} ${p.author_name}`.toLowerCase().includes(needle)));
    return sort === 'top' ? [...l].sort((a, b) => b.vote_count - a.vote_count || b.reply_count - a.reply_count) : l;
  }, [data, room, sort, q]);
  const savedN = (data || []).filter((p) => p.saved).length;

  return (
    <div className="screen cm">
      <Bar title="Community" back="/discover" right={
        <button className="bar__btn" aria-label={q === null ? 'Search Community' : 'Close search'} onClick={() => setQ(q === null ? '' : null)}><I n={q === null ? 'search' : 'close'} s={20} /></button>
      } />
      {q !== null && <input className="input cm-search" autoFocus type="search" placeholder="Search posts" value={q} onChange={(e) => setQ(e.target.value)} />}
      <div className="cm-col">
        <PostAs anon={anon} setAnon={setAnon} />
        <div className="cm-rooms" role="tablist" aria-label="Rooms">
          {['All', ...ROOMS].map((r) => <button key={r} role="tab" aria-selected={room === r} onClick={() => setRoom(r)}>{r}</button>)}
        </div>
        {prem && (
          <div className="cm-tabs">
            <button aria-pressed={sort === 'latest'} onClick={() => setSort('latest')}>Latest</button>
            <button aria-pressed={sort === 'top'} onClick={() => setSort('top')}>Top</button>
            <Link to="/community/saved">Saved · {savedN}</Link>
          </div>
        )}
        {!data ? (error ? <ErrorNote error={error} retry={reload} /> : <Skeleton />) : (
          <>
            {list.map((p) => <Thread key={p.id} p={p} act={act} />)}
            {!list.length && (
              <div className="cm-empty">
                <span className="cm-th__t">{q ? 'Nothing matches that search.' : room === 'All' ? 'No threads yet.' : `No threads in ${room} yet.`}</span>
                <span className="cm-th__x">{q ? 'Try another word, or start the thread yourself.' : 'Start the first one. Members who post early get the most replies.'}</span>
              </div>
            )}
          </>
        )}
        <button className="cm-start" onClick={() => nav('/community/new', { state: { room: room === 'All' ? 'General' : room, anon } })}>Start a thread · {POST_REWARD}</button>
        <p className="cm-foot">Moderated, with reporting and author blocking. Up to three rewarded posts a day.</p>
      </div>
      {act.sheet}
    </div>
  );
}

function Saved() {
  const { tier } = useApp();
  const { data, error, reload, setData } = useLoad(() => db.list<Post>('community_posts', { order: ['created_at', false], limit: 300 }));
  const act = usePostActions(data, setData, reload);
  const list = (data || []).filter((p) => p.saved);
  return (
    <div className="screen cm">
      <Bar title="Community" back="/community" />
      <div className="cm-col">
        <div className="cm-saved__h"><h1>Saved posts</h1><PremiumBadge /></div>
        <p className="cm-saved__p">Only you can see what you’ve saved, and authors are never told. Saving is part of Premium.</p>
        {tier !== 'premium' ? <Empty title="Saved posts come with TSB Premium."><Link className="btn btn--fill" to="/card/upgrade">See Premium</Link></Empty>
          : !data ? (error ? <ErrorNote error={error} retry={reload} /> : <Skeleton />)
          : list.length ? list.map((p) => <Thread key={p.id} p={p} act={act} />)
          : <div className="cm-empty"><span className="cm-th__t">Nothing saved yet.</span><span className="cm-th__x">Tap the bookmark on any thread to keep it here.</span></div>}
      </div>
      {act.sheet}
    </div>
  );
}

function Author({ name, tier, mine, official }: { name: string; tier: string; mine?: boolean; official?: boolean }) {
  return <span className="cm-th__meta"><b>{name}{mine ? ' (you)' : ''}</b>{official ? <TsbBadge /> : tier === 'premium' && <PremiumBadge />}</span>;
}

function PostView() {
  const id = useLocation().pathname.split('/').pop();
  const { me, toast } = useApp();
  const nav = useNavigate();
  const { data, error, reload, setData } = useLoad(async () => {
    const [p] = await db.list<Post>('community_posts', { eq: { id } });
    const r = await db.list<Reply>('community_replies', { eq: { post_id: id }, order: ['created_at', true] });
    return { p, r };
  }, [id]);
  const posts = data?.p ? [data.p] : null;
  const act = usePostActions(posts, (l) => data && setData({ ...data, p: l[0] }), () => nav('/community'));
  const [text, setText] = useState('');
  const [anon, setAnon] = usePostAs();
  const { busy, err, run } = useAction();
  if (!data) return <><Bar title="Community" back="/community" />{error ? <ErrorNote error={error} retry={reload} /> : <Skeleton />}</>;
  const p = data.p;
  if (!p) return <><Bar title="Community" back="/community" /><Empty title="This post isn’t available." /></>;
  return (
    <div className="screen cm">
      <Bar title={roomOf(p.room)} back="/community" />
      <div className="cm-col">
        <article className="cm-th cm-th--full">
          <div className="cm-th__meta">
            <b>{p.author_name}{p.mine ? ' (you)' : ''}</b>
            {p.official ? <TsbBadge /> : p.author_tier === 'premium' && <PremiumBadge />}
            <span>{roomOf(p.room)} · {ago(p.created_at)}</span>
          </div>
          <h1 className="cm-th__t">{p.title}</h1>
          {p.body && <p className="cm-th__x">{p.body}</p>}
          <div className="cm-th__acts">
            <button type="button" className={p.voted ? 'on' : ''} aria-pressed={p.voted} aria-label={`Upvote, ${p.vote_count}`} onClick={(e) => act.vote(e, p)}><I n="upvote" filled={p.voted} />{p.vote_count}</button>
            <span className="cm-th__r"><I n="chat" />{data.r.length}</span>
            <span style={{ flex: 1 }} />
            {me.tier === 'premium' && <button type="button" aria-pressed={p.saved} aria-label={p.saved ? 'Unsave' : 'Save'} onClick={(e) => act.save(e, p)}><I n="bookmark" s={16} filled={p.saved} /></button>}
            {p.mine
              ? <button type="button" className="cm-th__flag" onClick={async () => { if (confirm('Delete your post?')) { await db.remove('posts', { id: p.id }); toast('Deleted.'); nav('/community'); } }}>Delete</button>
              : <button type="button" className="cm-th__flag" aria-label="Report or block" onClick={(e) => act.flag(e, p)}><I n="flag" /></button>}
          </div>
        </article>

        <p className="k" style={{ marginTop: 6 }}>{data.r.length} {data.r.length === 1 ? 'reply' : 'replies'}</p>
        {data.r.map((r) => (
          <div key={r.id} className="cm-reply">
            <div className="cm-reply__h"><Author name={r.author_name} tier={r.author_tier} mine={r.mine} /><span>{ago(r.created_at)}</span></div>
            <p>{r.body}</p>
          </div>
        ))}
        {!data.r.length && <p className="cm-th__x">No replies yet. Be the first.</p>}

        <form className="cm-reply-form" onSubmit={(e) => { e.preventDefault(); run(async () => { await db.insert('replies', { post_id: p.id, body: text.trim(), as_pseudonym: anon }); setText(''); reload(); }); }}>
          <PostAs anon={anon} setAnon={setAnon} />
          <textarea className="input" style={{ minHeight: 90 }} maxLength={2000} placeholder="Write a reply…" value={text} onChange={(e) => setText(e.target.value)} />
          <button className="cm-start" disabled={busy || !text.trim()}>{busy ? 'Replying…' : 'Reply'}</button>
          {err && <p className="err">{err}</p>}
        </form>
      </div>
      {act.sheet}
    </div>
  );
}

function NewPost() {
  const { toast } = useApp();
  const nav = useNavigate();
  const st = (useLocation().state || {}) as { room?: string };
  const [anon, setAnon] = usePostAs();
  const [f, setF] = useState({ room: st.room && ROOMS.includes(st.room) ? st.room : 'General', title: '', body: '' });
  const { busy, err, run } = useAction();
  return (
    <div className="screen cm">
      <Bar title="Start a thread" back="/community" />
      <div className="cm-col">
        <PostAs anon={anon} setAnon={setAnon} />
        <Pick label="Room">
          <div className="cm-rooms cm-rooms--wrap" role="radiogroup" aria-label="Room">
            {ROOMS.map((r) => <button key={r} type="button" role="radio" aria-checked={f.room === r} aria-selected={f.room === r} onClick={() => setF({ ...f, room: r })}>{r}</button>)}
          </div>
        </Pick>
        <Field label="Title"><input className="input" maxLength={140} value={f.title} onChange={(e) => setF({ ...f, title: e.target.value })} placeholder="Ask or share something" /></Field>
        <Field label="Details (optional)"><textarea className="input" style={{ minHeight: 140 }} maxLength={4000} value={f.body} onChange={(e) => setF({ ...f, body: e.target.value })} /></Field>
        <button className="cm-start" disabled={busy || f.title.trim().length < 3}
          onClick={() => run(async () => { const p = await db.insert<{ id: string }>('posts', { room: f.room, title: f.title.trim(), body: f.body.trim(), as_pseudonym: anon }); toast('Posted.'); nav(`/community/${p.id}`, { replace: true }); })}>
          {busy ? 'Posting…' : `Post · ${POST_REWARD}`}
        </button>
        {err && <p className="err">{err}</p>}
        <p className="cm-foot">Be kind and specific. Posts are moderated; members can report and block. Up to three rewarded posts a day.</p>
      </div>
    </div>
  );
}

function Pick({ label, children }: { label: string; children: ReactNode }) {
  return <div><p className="k" style={{ marginBottom: 8 }}>{label}</p>{children}</div>;
}
