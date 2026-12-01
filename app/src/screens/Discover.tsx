// G1–G6, H1, H4–H5: business news from tsbcard.ng, The Corner, sharing a story, and Community.
import { useEffect, useRef, useState } from 'react';
import { Link, matchPath, useLocation } from 'react-router-dom';
import { db, stories, story, WP_URL } from '../lib/data';
import type { Content, Episode, Post, Story } from '../lib/types';
import { dayMonth, longDate } from '../lib/format';
import { share, openExternal } from '../lib/platform';
import Community from './Community';
import { Bar, Empty, ErrorNote, Icon, Sheet, Skeleton, useAction, useApp, useLoad } from '../ui/kit';


export default function Discover() {
  const { pathname } = useLocation();
  const m = (p: string) => matchPath(p, pathname);
  if (m('/discover/news/:id')) return <Read />;
  if (m('/discover/lesson/:id')) return <Lesson />;
  if (m('/discover/story/:id')) return <StorySeries />;
  if (pathname.startsWith('/community')) return <Community />;
  return <Home />;
}

function Home() {
  const { data, error, reload } = useLoad(stories);
  const { data: posts } = useLoad(() => db.list<Post>('community_posts', { order: ['created_at', false], limit: 3 }));
  const { data: extra } = useLoad(() => db.list<Content>('content', { order: ['created_at', false], limit: 100 }));
  const of = (k: Content['kind']) => (extra || []).filter((c) => c.kind === k);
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
        {rest.slice(0, 2).map((s) => <StoryRow key={s.id} s={s} />)}
      </div>
      <Ad ad={of('ad')[0]} />
      <div className="list">
        {rest.slice(2, 5).map((s) => <StoryRow key={s.id} s={s} />)}
      </div>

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
          <div className="sec__h"><span className="k">Stories</span></div>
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
