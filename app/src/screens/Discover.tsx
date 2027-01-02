// G1–G6, H1, H4–H5: the TSB Briefing from tsbcard.ng, business stories (video), business news from top sources, The Corner, sharing a story, and Community.
import { useEffect, useRef, useState } from 'react';
import { Link, matchPath, useLocation, useNavigate, } from 'react-router-dom';
import { db, news, stories, story, WP_URL } from '../lib/data';
import type { Content, Episode, Post, Reply, Story } from '../lib/types';
import { ago, dayMonth, longDate } from '../lib/format';
import { share, openExternal } from '../lib/platform';
import { NewsPost, NewsRow, NewsPage } from './News';
import Stories, { StoryTiles } from './Stories';
import { Bar, Empty, ErrorNote, Field, Icon, Sheet, Skeleton, useAction, useApp, useLoad } from '../ui/kit';

export const ROOMS = ['Leadership', 'Hiring', 'Money', 'Sales', 'Work-life', 'Ask anything'];

export default function Discover() {
  const { pathname } = useLocation();
  const m = (p: string) => matchPath(p, pathname);
  if (m('/discover/stories/:id') || m('/discover/stories')) return <Stories />;
  if (m('/discover/news/post/:id')) return <NewsPost />;
  if (m('/discover/news')) return <NewsPage />;
  if (m('/discover/news/:id')) return <Read />;
  if (m('/discover/lesson/:id')) return <Lesson />;
  if (m('/discover/story/:id')) return <StorySeries />;
  if (m('/community/new')) return <NewPost />;
  if (m('/community/:id')) return <PostView />;
  if (m('/community')) return <Community />;
  return <Home />;
}

function Home() {
  const { data, error, reload } = useLoad(stories);
  const { data: posts } = useLoad(() => db.list<Post>('community_posts', { order: ['created_at', false], limit: 3 }));
  const { data: extra } = useLoad(async () => (await Promise.all(['lesson', 'story', 'role', 'ad'].map((kind) => db.list<Content>('content', { eq: { kind }, order: ['created_at', false], limit: 20 })))).flat());
  const { data: top } = useLoad(() => news());
  const of = (k: Content['kind']) => (extra || []).filter((c) => c.kind === k);
  if (!data) return error ? <ErrorNote error={error} retry={reload} /> : <Skeleton />;
  const briefing = data.filter((s) => !s.corner);
  const corner = data.filter((s) => s.corner);
  const [lead, ...rest] = briefing;
  return (
    <div className="screen">
      <div className="top"><h1 className="h1" style={{ fontSize: 30 }}>Discover</h1></div>
      <StoryTiles />
      <p className="k" style={{ marginTop: 28 }}>Morning briefing · {longDate()}</p>
      {lead ? (
        <Link to={`/discover/news/${lead.id}`} style={{ display: 'block', marginTop: 12 }}>
          {lead.image ? <img className="cover" src={lead.image} alt="" /> : <div className="cover" />}
          <p className="k" style={{ marginTop: 12 }}>{lead.category} · {lead.minutes} min</p>
          <h2 className="h2" style={{ marginTop: 4 }}>{lead.title}</h2>
          <p className="small" style={{ marginTop: 6 }}>{lead.excerpt}</p>
        </Link>
      ) : <p className="small" style={{ marginTop: 12 }}>Today’s stories arrive at 7:30.</p>}
      <div className="list" style={{ marginTop: 12 }}>
        {rest.slice(0, 2).map((s) => <StoryRow key={s.id} s={s} />)}
      </div>
      <Ad ad={of('ad')[0]} />
      <div className="list">
        {rest.slice(2, 5).map((s) => <StoryRow key={s.id} s={s} />)}
      </div>

      {top && top.stories.length > 0 && (
        <section className="sec">
          <div className="sec__h"><span className="k">Business news · top sources</span><Link to="/discover/news">See all</Link></div>
          <div className="list">{top.stories.slice(0, 5).map((s) => <NewsRow key={s.id} s={s} />)}</div>
          <Link to="/discover/news" className="btn btn--block" style={{ marginTop: 12 }}>Open Business news</Link>
        </section>
      )}

      {of('lesson').length > 0 && (
        <section className="sec">
          <div className="sec__h"><span className="k">Audio lessons</span></div>
          <div className="list">
            {of('lesson').slice(0, 4).map((l) => (
              <Link key={l.id} to={`/discover/lesson/${l.id}`}>
                <span className="av"><Icon n="play" s={16} /></span>
                <span className="list__main"><span className="list__t">{l.title}</span><span className="list__s">{l.meta.minutes ? `${l.meta.minutes} min · ` : ''}{l.summary}</span></span>
              </Link>
            ))}
          </div>
        </section>
      )}

      {of('story').length > 0 && (
        <section className="sec">
          <div className="sec__h"><span className="k">Story series</span></div>
          <div className="list">
            {of('story').slice(0, 3).map((st) => (
              <Link key={st.id} to={`/discover/story/${st.id}`}>
                <span className="av"><Icon n="book" s={16} /></span>
                <span className="list__main"><span className="list__t">{st.title}</span><span className="list__s">{st.summary}</span></span>
                <Icon n="chev" s={18} />
              </Link>
            ))}
          </div>
          <p className="tiny" style={{ marginTop: 6 }}>Episodes 1 and 2 are free. After that, 20 coins an episode, yours for good.</p>
        </section>
      )}

      {corner.length > 0 && (
        <section className="sec">
          <div className="sec__h"><span className="k">The Corner · cardholder profiles</span></div>
          <div className="list">{corner.slice(0, 3).map((s) => <StoryRow key={s.id} s={s} />)}</div>
          <p className="tiny" style={{ marginTop: 6 }}>A new profile every Sunday.</p>
        </section>
      )}

      {of('role').length > 0 && (
        <section className="sec">
          <div className="sec__h"><span className="k">Roles for you</span></div>
          <div className="list">
            {of('role').slice(0, 4).map((r) => (
              <a key={r.id} href={r.link} target="_blank" rel="noopener">
                <span className="av"><Icon n="briefcase" s={16} /></span>
                <span className="list__main"><span className="list__t">{r.title}</span><span className="list__s">{[r.meta.org, r.meta.place, r.meta.type].filter(Boolean).join(' · ')}</span></span>
                <Icon n="chev" s={18} />
              </a>
            ))}
          </div>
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
      <MidStoryAd />
      <button className="btn btn--block" style={{ marginTop: 20 }} onClick={() => setSheet(true)}><Icon n="share" s={18} />Share this story</button>
      <Sheet open={sheet} onClose={() => setSheet(false)} label="Share">
        <p className="list__t">{data.title}</p>
        <div className="grid3" style={{ gridTemplateColumns: 'repeat(5, 1fr)', marginTop: 16 }}>
          {([['wa', 'wa', 'WhatsApp'], ['li', 'link', 'LinkedIn'], ['mail', 'mail', 'Email'], ['copy', 'link', 'Copy link'], ['more', 'more', 'More']] as const).map(([k, ic, l]) => (
            <button key={k} className="act" style={{ alignItems: 'center', minHeight: 76, padding: 8, fontSize: 12 }} onClick={() => go(k)}><Icon n={ic} /><span style={{ fontSize: 12 }}>{l}</span></button>
          ))}
        </div>
        <p className="tiny" style={{ marginTop: 12 }}>Anyone you send it to can read the whole story, no app needed. Joining the conversation takes a TSB Card.</p>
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
  const about = (useLocation().state as { about?: string } | null)?.about; // from Discuss on a business story
  const [f, setF] = useState({ room: ROOMS[0], title: about ? `Business story: ${about}`.slice(0, 140) : '', body: '', anon: false });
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

// ---------- G: labelled partner messages. Pro: at most two (one in the feed, one mid-story). Premium: none. ----------
function Ad({ ad }: { ad?: Content }) {
  const { tier } = useApp();
  const [why, setWhy] = useState(false);
  if (!ad || tier === 'premium') return null;
  return (
    <div className="sponsored" style={{ margin: '12px 0' }}>
      <p className="k"><span>Sponsored · {ad.partner}</span><button className="u small" style={{ background: 'none', border: 0, padding: 0, cursor: 'pointer', color: 'var(--sub)' }} onClick={() => setWhy(true)}>Why am I seeing this?</button></p>
      {ad.image_url ? <img className="cover" src={ad.image_url} alt="" /> : null}
      <p style={{ fontWeight: 600 }}>{ad.title}</p>
      <p className="small">{ad.summary}</p>
      {ad.link && <button className="btn btn--sm" style={{ justifySelf: 'start' }} onClick={() => openExternal(ad.link)}>Learn more</button>}
      <Sheet open={why} onClose={() => setWhy(false)} label="Why am I seeing this?">
        <p className="h3">Why am I seeing this?</p>
        <p style={{ marginTop: 8 }}>{ad.meta.why || 'You’re on TSB Pro. Pro shows up to two labelled partner messages in Business news. Premium has none.'}</p>
        <p className="small" style={{ marginTop: 8 }}>Partners never see who you are or what you read.</p>
        <Link to="/card/upgrade" className="btn btn--fill btn--block" style={{ marginTop: 16 }}>See Premium</Link>
      </Sheet>
    </div>
  );
}

function MidStoryAd() {
  const { data } = useLoad(() => db.list<Content>('content', { eq: { kind: 'ad' }, order: ['created_at', false], limit: 2 }));
  return <Ad ad={data?.[1] || data?.[0]} />;
}

// ---------- H2: audio lesson player ----------
const SPEEDS = [0.75, 1, 1.25, 1.5, 2];
function Lesson() {
  const id = Number(useLocation().pathname.split('/').pop());
  const { data } = useLoad(() => db.one<Content>('content', { id }), [id]);
  const audio = useRef<HTMLAudioElement>(null);
  const [t, setT] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [speed, setSpeed] = useState(1);
  const [marks, setMarks] = useState<number[]>(() => { try { return JSON.parse(localStorage.getItem(`tsb-marks-${id}`) || '[]'); } catch { return []; } });
  const total = (data?.meta.minutes || 10) * 60;
  // Without an audio file yet (demo), the clock still runs so the player can be tried.
  useEffect(() => {
    if (!playing || data?.audio_url) return;
    const i = setInterval(() => setT((x) => Math.min(total, x + speed)), 1000);
    return () => clearInterval(i);
  }, [playing, speed, total, data?.audio_url]);
  if (!data) return <><Bar /><Skeleton /></>;
  const seek = (s: number) => { const v = Math.max(0, Math.min(total, s)); setT(v); if (audio.current) audio.current.currentTime = v; };
  const toggle = () => { const a = audio.current; if (a) { if (playing) a.pause(); else a.play().catch(() => {}); } setPlaying(!playing); };
  const mmss = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
  const mark = () => { const m = [...new Set([...marks, Math.floor(t)])].sort((a, b) => a - b); setMarks(m); try { localStorage.setItem(`tsb-marks-${id}`, JSON.stringify(m)); } catch { /* */ } };
  return (
    <div className="screen">
      <Bar title="Lesson" right={<button className="bar__btn" aria-label="Bookmark this moment" onClick={mark}><Icon n="bookmark" s={20} /></button>} />
      <p className="k">Audio lesson · {data.meta.minutes} min</p>
      <h1 className="h2" style={{ marginTop: 6 }}>{data.title}</h1>
      <p className="small" style={{ marginTop: 6 }}>{data.summary}</p>
      <div className="player" style={{ marginTop: 18 }}>
        {data.audio_url && <audio ref={audio} src={data.audio_url} preload="metadata" onTimeUpdate={(e) => setT(e.currentTarget.currentTime)} onEnded={() => setPlaying(false)} />}
        <input type="range" min={0} max={total} value={t} onChange={(e) => seek(Number(e.target.value))} aria-label="Position" />
        <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12, opacity: .7, fontVariantNumeric: 'tabular-nums' }}><span>{mmss(t)}</span><span>-{mmss(total - t)}</span></div>
        <div className="player__row">
          <button className="player__skip" onClick={() => seek(t - 15)} aria-label="Back 15 seconds">−15s</button>
          <button className="player__play" onClick={toggle} aria-label={playing ? 'Pause' : 'Play'}><Icon n={playing ? 'pause' : 'play'} s={26} w={2.2} /></button>
          <button className="player__skip" onClick={() => seek(t + 15)} aria-label="Forward 15 seconds">+15s</button>
        </div>
        <div className="seg" style={{ marginTop: 14 }} role="group" aria-label="Speed">
          {SPEEDS.map((v) => <button key={v} aria-pressed={v === speed} onClick={() => { setSpeed(v); if (audio.current) audio.current.playbackRate = v; }}>{v}×</button>)}
        </div>
      </div>
      {!!data.meta.chapters?.length && (
        <section className="sec">
          <div className="sec__h"><span className="k">Chapters</span></div>
          <ul className="list">{data.meta.chapters.map((c) => <li key={c.at}><button style={{ all: 'unset', cursor: 'pointer', display: 'flex', width: '100%', justifyContent: 'space-between', gap: 12 }} onClick={() => seek(c.at)}><span style={{ fontWeight: t >= c.at ? 600 : 400 }}>{c.t}</span><span className="list__end">{mmss(c.at)}</span></button></li>)}</ul>
        </section>
      )}
      {marks.length > 0 && (
        <section className="sec">
          <div className="sec__h"><span className="k">Your bookmarks</span></div>
          <div className="chips">{marks.map((m) => <button key={m} className="chip" onClick={() => seek(m)}>{mmss(m)}</button>)}</div>
        </section>
      )}
    </div>
  );
}

// ---------- H3: story reader. Episodes 1–2 free, then 20 coins each, unlocked forever. ----------
function StorySeries() {
  const id = Number(useLocation().pathname.split('/').pop());
  const { toast } = useApp();
  const { data } = useLoad(async () => {
    const [st, eps, unl] = await Promise.all([db.one<Content>('content', { id }), db.list<Episode>('episodes', { eq: { story_id: id }, order: ['n', true] }), db.list<{ episode_id: number }>('unlocks')]);
    return { st, eps, open: new Set(unl.map((u) => u.episode_id)) };
  }, [id]);
  const [reading, setReading] = useState<{ ep: Episode; body: string } | null>(null);
  const { busy, err, run, setErr } = useAction();
  if (!data) return <><Bar /><Skeleton /></>;
  if (!data.st) return <><Bar /><Empty title="Story not found." /></>;
  const read = (ep: Episode) => run(async () => {
    const paid = ep.n > 2 && !data.open.has(ep.id);
    const body = await db.rpc<string>('read_episode', { ep: ep.id });
    if (paid) { data.open.add(ep.id); toast('Unlocked for 20 coins. It’s yours for good.'); }
    setReading({ ep, body });
  });
  if (reading) return (
    <div className="screen">
      <Bar title={data.st.title} back={false} right={<button className="bar__btn" aria-label="Close" onClick={() => setReading(null)}><Icon n="close" s={22} /></button>} />
      <p className="k">Episode {reading.ep.n}</p>
      <h1 className="h2" style={{ marginTop: 6 }}>{reading.ep.title}</h1>
      <div className="article">{reading.body.split(/\n{2,}/).map((p, i) => <p key={i}>{p}</p>)}</div>
      {data.eps.find((e) => e.n === reading.ep.n + 1) && <button className="btn btn--fill btn--block" style={{ marginTop: 20 }} disabled={busy} onClick={() => read(data.eps.find((e) => e.n === reading.ep.n + 1)!)}>Next episode</button>}
    </div>
  );
  return (
    <div className="screen">
      <Bar title="Story" />
      <h1 className="h2">{data.st.title}</h1>
      <p className="small" style={{ marginTop: 6 }}>{data.st.summary}</p>
      <ul className="list" style={{ marginTop: 16 }}>
        {data.eps.map((ep) => {
          const open = ep.n <= 2 || data.open.has(ep.id);
          return (
            <li key={ep.id}>
              <span className="av">{ep.n}</span>
              <span className="list__main"><span className="list__t">{ep.title}</span><span className="list__s">{ep.n <= 2 ? 'Free' : open ? 'Unlocked' : '20 coins'}</span></span>
              <button className="btn btn--sm" disabled={busy} onClick={() => { setErr(''); read(ep); }}>{open ? 'Read' : <><Icon n="lock" s={14} />Unlock</>}</button>
            </li>
          );
        })}
      </ul>
      {err && <p className="err">{err}{/coins/.test(err) && <> <Link to="/me/buy" className="u">Get coins</Link></>}</p>}
    </div>
  );
}
