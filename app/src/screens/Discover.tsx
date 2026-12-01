// G1–G6, H1, H4–H5: business news from tsbcard.ng, The Corner, sharing a story, and Community.
import { useState } from 'react';
import { Link, matchPath, useLocation, useNavigate, } from 'react-router-dom';
import { db, stories, story, WP_URL } from '../lib/data';
import type { Post, Reply, Story } from '../lib/types';
import { ago, dayMonth, longDate } from '../lib/format';
import { share } from '../lib/platform';
import { Bar, Empty, ErrorNote, Field, Icon, Sheet, Skeleton, useAction, useApp, useLoad } from '../ui/kit';

export const ROOMS = ['Leadership', 'Hiring', 'Money', 'Sales', 'Work-life', 'Ask anything'];

export default function Discover() {
  const { pathname } = useLocation();
  const m = (p: string) => matchPath(p, pathname);
  if (m('/discover/news/:id')) return <Read />;
  if (m('/community/new')) return <NewPost />;
  if (m('/community/:id')) return <PostView />;
  if (m('/community')) return <Community />;
  return <Home />;
}

function Home() {
  const { data, error, reload } = useLoad(stories);
  const { data: posts } = useLoad(() => db.list<Post>('community_posts', { order: ['created_at', false], limit: 3 }));
  if (!data) return error ? <ErrorNote error={error} retry={reload} /> : <Skeleton />;
  const news = data.filter((s) => !s.corner);
  const corner = data.filter((s) => s.corner);
  const [lead, ...rest] = news;
  return (
    <div className="screen">
      <div className="top"><h1 className="h1" style={{ fontSize: 30 }}>Discover</h1></div>
      <p className="k">Morning briefing · {longDate()}</p>
      {lead ? (
        <Link to={`/discover/news/${lead.id}`} style={{ display: 'block', marginTop: 12 }}>
          {lead.image ? <img className="cover" src={lead.image} alt="" /> : <div className="cover" />}
          <p className="k" style={{ marginTop: 12 }}>{lead.category} · {lead.minutes} min</p>
          <h2 className="h2" style={{ marginTop: 4 }}>{lead.title}</h2>
          <p className="small" style={{ marginTop: 6 }}>{lead.excerpt}</p>
        </Link>
      ) : <p className="small" style={{ marginTop: 12 }}>Today’s stories arrive at 7:30.</p>}
      <div className="list" style={{ marginTop: 12 }}>
        {rest.slice(0, 5).map((s) => <StoryRow key={s.id} s={s} />)}
      </div>

      {corner.length > 0 && (
        <section className="sec">
          <div className="sec__h"><span className="k">The Corner · cardholder profiles</span></div>
          <div className="list">{corner.slice(0, 3).map((s) => <StoryRow key={s.id} s={s} />)}</div>
          <p className="tiny" style={{ marginTop: 6 }}>A new profile every Sunday.</p>
        </section>
      )}

      <section className="sec">
        <div className="sec__h"><span className="k">Community</span><Link to="/community">See all</Link></div>
        <div className="list">
          {(posts || []).map((p) => (
            <Link key={p.id} to={`/community/${p.id}`}>
              <span className="list__main"><span className="tiny">{p.author_name} · {p.room}</span><span className="list__t">{p.title}</span></span>
              <span className="list__end">{p.reply_count} <Icon n="reply" s={14} /></span>
            </Link>
          ))}
        </div>
        <Link to="/community" className="btn btn--block" style={{ marginTop: 12 }}>Open Community</Link>
      </section>
    </div>
  );
}

function StoryRow({ s }: { s: Story }) {
  return (
    <Link to={`/discover/news/${s.id}`} style={{ alignItems: 'flex-start' }}>
      <span className="list__main"><span className="k">{s.category} · {s.minutes} min</span><span className="list__t" style={{ marginTop: 4 }}>{s.title}</span><span className="tiny">TSB Briefing · {dayMonth(s.date)}</span></span>
      {s.image ? <img className="thumb" src={s.image} alt="" /> : <span className="thumb" />}
    </Link>
  );
}

function Read() {
  const id = useLocation().pathname.split('/').pop();
  const { me, toast } = useApp();
  const { data, error, reload } = useLoad(() => story(Number(id)), [id]);
  const [sheet, setSheet] = useState(false);
  const [link, setLink] = useState('');
  if (!data) return <><Bar />{error ? <ErrorNote error={error} retry={reload} /> : data === null ? <Empty title="Story not found." /> : <Skeleton />}</>;
  const makeLink = async () => {
    if (link) return link;
    const token = Array.from(crypto.getRandomValues(new Uint8Array(8)), (b) => 'abcdefghjkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789'[b % 55]).join('');
    await db.insert('shares', { token, post_id: data.id, sharer: me.id });
    const url = `${WP_URL}/n/${token}`;
    setLink(url);
    return url;
  };
  const go = async (how: 'wa' | 'li' | 'mail' | 'copy' | 'more') => {
    const url = await makeLink().catch(() => '');
    if (!url) return toast('Couldn’t make a link. Try again.');
    const t = encodeURIComponent(`${data.title} ${url}`);
    if (how === 'wa') window.open(`https://wa.me/?text=${t}`, '_blank');
    if (how === 'li') window.open(`https://www.linkedin.com/sharing/share-offsite/?url=${encodeURIComponent(url)}`, '_blank');
    if (how === 'mail') location.href = `mailto:?subject=${encodeURIComponent(data.title)}&body=${t}`;
    if (how === 'copy') { await navigator.clipboard?.writeText(url); toast('Link copied.'); }
    if (how === 'more') await share({ title: data.title, url });
    setSheet(false);
  };
  return (
    <div className="screen">
      <Bar right={<button className="bar__btn" aria-label="Share" onClick={() => setSheet(true)}><Icon n="share" /></button>} />
      <p className="k">{data.category} · {data.minutes} min · {dayMonth(data.date)}</p>
      <h1 className="h1" style={{ margin: '8px 0 16px' }}>{data.title}</h1>
      {data.image && <img className="cover" src={data.image} alt="" style={{ marginBottom: 18 }} />}
      <div className="article" dangerouslySetInnerHTML={{ __html: sanitize(data.html || `<p>${data.excerpt}</p>`) }} />
      <button className="btn btn--block" style={{ marginTop: 20 }} onClick={() => setSheet(true)}><Icon n="share" s={18} />Share this story</button>
      <Sheet open={sheet} onClose={() => setSheet(false)} label="Share">
        <p className="list__t">{data.title}</p>
        <div className="grid3" style={{ gridTemplateColumns: 'repeat(5, 1fr)', marginTop: 16 }}>
          {([['wa', 'wa', 'WhatsApp'], ['li', 'link', 'LinkedIn'], ['mail', 'mail', 'Email'], ['copy', 'link', 'Copy link'], ['more', 'more', 'More']] as const).map(([k, ic, l]) => (
            <button key={k} className="act" style={{ alignItems: 'center', minHeight: 76, padding: 8, fontSize: 12 }} onClick={() => go(k)}><Icon n={ic} /><span style={{ fontSize: 12 }}>{l}</span></button>
          ))}
        </div>
        <p className="tiny" style={{ marginTop: 12 }}>Anyone you send it to can read the whole story, no app needed. Joining the conversation takes a TSB card.</p>
        <button className="btn btn--block" style={{ marginTop: 14 }} onClick={() => setSheet(false)}>Cancel</button>
      </Sheet>
    </div>
  );
}

/** Stories come from our own WordPress site, but strip scripts and handlers anyway. */
function sanitize(html: string) {
  const d = new DOMParser().parseFromString(html, 'text/html');
  d.querySelectorAll('script,style,iframe,object,embed,form').forEach((n) => n.remove());
  d.querySelectorAll('*').forEach((el) => [...el.attributes].forEach((a) => { if (a.name.startsWith('on') || /^javascript:/i.test(a.value)) el.removeAttribute(a.name); }));
  return d.body.innerHTML;
}

function Community() {
  const { tier } = useApp();
  const [room, setRoom] = useState('All');
  const [saved, setSaved] = useState(false);
  const { data, error, reload } = useLoad(() => db.list<Post>('community_posts', { order: ['created_at', false], limit: 200 }));
  const list = (data || []).filter((p) => (room === 'All' || p.room === room) && (!saved || p.saved));
  return (
    <div className="screen">
      <Bar title="Community" back="/discover" right={<Link className="bar__btn" to="/community/new" aria-label="New post"><Icon n="plus" s={22} /></Link>} />
      <div className="chips">
        {['All', ...ROOMS].map((r) => <button key={r} className="chip" aria-pressed={room === r && !saved} onClick={() => { setRoom(r); setSaved(false); }}>{r}</button>)}
        {tier === 'premium' && <button className="chip" aria-pressed={saved} onClick={() => setSaved(!saved)}><Icon n="bookmark" s={14} /> Saved</button>}
      </div>
      {!data ? (error ? <ErrorNote error={error} retry={reload} /> : <Skeleton />) : (
        <div style={{ marginTop: 12 }} className="stack">
          {list.map((p) => <PostCard key={p.id} p={p} />)}
          {!list.length && <Empty title={saved ? 'No saved posts yet.' : 'Be the first to post here.'}><Link className="btn btn--fill" to="/community/new">Write a post</Link></Empty>}
        </div>
      )}
      <p className="tiny" style={{ marginTop: 16 }}>Verified cardholders only. Post as yourself or a pseudonym; Premium shows a badge either way. Up to three posts a day earn 5 coins each.</p>
    </div>
  );
}

function Author({ name, tier, mine }: { name: string; tier: string; mine?: boolean }) {
  return <span className="tiny" style={{ display: 'flex', gap: 6, alignItems: 'center', color: 'var(--fg)' }}><b>{name}{mine ? ' (you)' : ''}</b>{tier === 'premium' && <span className="tag tag--fill" style={{ fontSize: 9, padding: '3px 5px' }}>Premium</span>}</span>;
}

function PostCard({ p }: { p: Post }) {
  return (
    <Link to={`/community/${p.id}`} className="tile" style={{ display: 'block' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8 }}><Author name={p.author_name} tier={p.author_tier} mine={p.mine} /><span className="tiny">{p.room} · {ago(p.created_at)}</span></div>
      <p className="h3" style={{ marginTop: 8, fontSize: 17 }}>{p.title}</p>
      {p.body && <p className="small" style={{ marginTop: 4, display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden' }}>{p.body}</p>}
      <p className="tiny" style={{ marginTop: 10, display: 'flex', gap: 6, alignItems: 'center' }}><Icon n="reply" s={14} />{p.reply_count} {p.reply_count === 1 ? 'reply' : 'replies'}</p>
    </Link>
  );
}

function PostView() {
  const id = useLocation().pathname.split('/').pop();
  const { tier, toast, me } = useApp();
  const nav = useNavigate();
  const { data, error, reload, setData } = useLoad(async () => {
    const [p] = await db.list<Post>('community_posts', { eq: { id } });
    const r = await db.list<Reply>('community_replies', { eq: { post_id: id }, order: ['created_at', true] });
    return { p, r };
  }, [id]);
  const [text, setText] = useState('');
  const [anon, setAnon] = useState(false);
  const { busy, err, run } = useAction();
  if (!data) return <><Bar title="Community" />{error ? <ErrorNote error={error} retry={reload} /> : <Skeleton />}</>;
  const p = data.p;
  if (!p) return <><Bar title="Community" /><Empty title="This post isn’t available." /></>;
  const toggleSave = async () => {
    if (tier !== 'premium') return toast('Saved posts come with TSB Premium.');
    if (p.saved) await db.remove('saved_posts', { post_id: p.id }); else await db.insert('saved_posts', { post_id: p.id });
    setData({ ...data, p: { ...p, saved: !p.saved } });
    toast(p.saved ? 'Removed from saved.' : 'Saved. Only you can see this; authors are never told.');
  };
  return (
    <div className="screen">
      <Bar title={p.room} back="/community" right={<button className="bar__btn" aria-label={p.saved ? 'Unsave' : 'Save'} onClick={toggleSave}><Icon n="bookmark" /></button>} />
      <Author name={p.author_name} tier={p.author_tier} mine={p.mine} />
      <h1 className="h2" style={{ marginTop: 8 }}>{p.title}</h1>
      {p.body && <p style={{ marginTop: 10, whiteSpace: 'pre-wrap' }}>{p.body}</p>}
      <div className="row-gap" style={{ marginTop: 14 }}>
        <span className="tiny">{ago(p.created_at)}</span>
        {!p.mine && <button className="tiny u" style={{ background: 'none', border: 0, cursor: 'pointer' }} onClick={async () => { await db.insert('reports', { post_id: p.id }); toast('Reported. A moderator will look at it.'); }}>Report</button>}
        {p.mine && <button className="tiny u" style={{ background: 'none', border: 0, cursor: 'pointer' }} onClick={async () => { if (confirm('Delete your post?')) { await db.remove('posts', { id: p.id }); nav('/community'); } }}>Delete</button>}
      </div>
      <section className="sec">
        <div className="sec__h"><span className="k">{data.r.length} {data.r.length === 1 ? 'reply' : 'replies'}</span></div>
        <div className="list">
          {data.r.map((r) => <div key={r.id} style={{ padding: '12px 0', borderBottom: '1px solid var(--rule)' }}><Author name={r.author_name} tier={r.author_tier} mine={r.mine} /><p style={{ marginTop: 6, whiteSpace: 'pre-wrap' }}>{r.body}</p><p className="tiny" style={{ marginTop: 4 }}>{ago(r.created_at)}</p></div>)}
        </div>
        <form style={{ marginTop: 14 }} onSubmit={(e) => { e.preventDefault(); run(async () => { await db.insert('replies', { post_id: p.id, body: text.trim(), as_pseudonym: anon }); setText(''); reload(); }); }}>
          <textarea className="input" style={{ minHeight: 80 }} placeholder="Write a reply…" value={text} onChange={(e) => setText(e.target.value)} />
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10, marginTop: 10 }}>
            <label className="small" style={{ display: 'flex', gap: 8, alignItems: 'center' }}><input type="checkbox" checked={anon} onChange={(e) => setAnon(e.target.checked)} />As {me.pseudonym}</label>
            <button className="btn btn--fill btn--sm" disabled={busy || !text.trim()}>Reply</button>
          </div>
          {err && <p className="err">{err}</p>}
        </form>
      </section>
    </div>
  );
}

function NewPost() {
  const { me, toast } = useApp();
  const nav = useNavigate();
  const [f, setF] = useState({ room: ROOMS[0], title: '', body: '', anon: false });
  const { busy, err, run } = useAction();
  return (
    <div className="screen">
      <Bar title="New post" back="/community" />
      <Field label="Room"><select className="input" value={f.room} onChange={(e) => setF({ ...f, room: e.target.value })}>{ROOMS.map((r) => <option key={r}>{r}</option>)}</select></Field>
      <Field label="Title"><input className="input" maxLength={140} value={f.title} onChange={(e) => setF({ ...f, title: e.target.value })} placeholder="Ask or share something" /></Field>
      <Field label="Details (optional)"><textarea className="input" maxLength={4000} value={f.body} onChange={(e) => setF({ ...f, body: e.target.value })} /></Field>
      <p className="k" style={{ marginTop: 18 }}>Post as</p>
      <div className="seg" style={{ marginTop: 8 }}>
        <button type="button" aria-pressed={!f.anon} onClick={() => setF({ ...f, anon: false })}>{me.name}</button>
        <button type="button" aria-pressed={f.anon} onClick={() => setF({ ...f, anon: true })}>{me.pseudonym}</button>
      </div>
      {me.tier === 'premium' && <p className="tiny" style={{ marginTop: 8 }}>Your Premium badge shows either way.</p>}
      <button className="btn btn--fill btn--block" style={{ marginTop: 20 }} disabled={busy || f.title.trim().length < 3}
        onClick={() => run(async () => { const p = await db.insert<{ id: string }>('posts', { room: f.room, title: f.title.trim(), body: f.body.trim(), as_pseudonym: f.anon }); toast('Posted.'); nav(`/community/${p.id}`, { replace: true }); })}>
        {busy ? 'Posting…' : 'Post'}
      </button>
      {err && <p className="err">{err}</p>}
      <p className="tiny" style={{ marginTop: 12 }}>Be kind and specific. Posts are moderated; members can report and block.</p>
    </div>
  );
}
