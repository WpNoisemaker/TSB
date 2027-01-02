// Business stories: a full-screen feed of short videos. Swipe up for the next one, tap to pause, double-tap to like.
import { useCallback, useEffect, useLayoutEffect, useRef, useState, type KeyboardEvent as Key } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { mark, videos } from '../lib/data';
import type { Video } from '../lib/types';
import { reducedMotion, share } from '../lib/platform';
import { ErrorNote, Icon, Skeleton, useApp, useLoad } from '../ui/kit';

const clock = (s = 0) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
const short = (n: number) => (n < 1000 ? String(n) : `${(n / 1000).toFixed(n < 10000 ? 1 : 0).replace(/\.0$/, '')}K`);

/** Once the story playing is well ahead of its own download, fetch the next one so a swipe starts at once. */
function warm(v: HTMLVideoElement, next?: HTMLVideoElement) {
  if (!next || next.preload === 'auto' || (navigator as { connection?: { saveData?: boolean } }).connection?.saveData) return;
  const b = v.buffered, end = b.length ? b.end(b.length - 1) : 0;
  if (end - v.currentTime > 20 || (v.duration && end >= v.duration - 0.5)) next.preload = 'auto';
}

/** The row at the top of Discover. Each cover opens the feed on that story. */
export function StoryTiles() {
  const { data } = useLoad(videos);
  if (!data) return null;
  return (
    <section style={{ marginTop: 4 }}>
      <div className="sec__h"><span className="k">Business stories</span>{data.length > 0 && <Link to="/discover/stories">Watch all</Link>}</div>
      {data.length ? (
        <div className="reel">
          {data.slice(0, 10).map((v) => (
            <Link key={v.id} to={`/discover/stories/${v.id}`} className="reel__i">
              {v.image_url && <img src={v.image_url} alt="" loading="lazy" />}
              {!!v.meta.seconds && <span className="reel__d"><Icon n="play" s={10} w={2.4} />{clock(v.meta.seconds)}</span>}
              <span className="reel__t">{v.title}</span>
            </Link>
          ))}
        </div>
      ) : (
        <Link to="/discover/stories" className="tile tile--dark bk" style={{ display: 'block', marginTop: 12 }}>
          <p className="h3">Two-minute stories behind the businesses you know.</p>
          <p className="small" style={{ marginTop: 6 }}>The first ones are on the way.</p>
        </Link>
      )}
    </section>
  );
}

export default function Stories() {
  const { pathname } = useLocation();
  useState(() => { lastSeen = Number(pathname.split('/')[3]) || lastSeen; }); // once, before the feed opens: start on the story in the link
  const [only, setOnly] = useState<number[] | null>(null); // Saved: the ids saved when the tab was opened, so un-saving doesn't pull a story away mid-watch
  const { data, error, reload, setData } = useLoad(videos);
  const list = (data || []).filter((v) => !only || only.includes(v.id));
  const change = (id: number, patch: Partial<Video>) => setData((d) => d && d.map((v) => (v.id === id ? { ...v, ...patch } : v)));
  return (
    <div className="st">
      <header className="st__top">
        <Link className="bar__btn" to="/discover" aria-label="Back to Discover"><Icon n="back" s={24} /></Link>
        <h1 className="sr">Business stories</h1>
        <div className="st__tabs" role="group" aria-label="Show">
          <button aria-pressed={!only} onClick={() => setOnly(null)}>Stories</button>
          <button aria-pressed={!!only} onClick={() => setOnly((data || []).filter((v) => v.saved).map((v) => v.id))}>Saved</button>
        </div>
      </header>
      {!data ? <div className="st__note">{error ? <ErrorNote error={error} retry={reload} /> : <Skeleton rows={2} />}</div>
        : list.length ? <Feed key={only ? 'saved' : 'all'} list={list} startId={lastSeen} change={change} />
        : only ? <Note title="Nothing saved yet." text="Tap Save on a story and it waits for you here."><button className="btn btn--fill" onClick={() => setOnly(null)}>Watch stories</button></Note>
        : <Note title="The first stories are on the way." text="Two-minute videos on the businesses, founders and deals worth knowing."><Link className="btn btn--fill" to="/discover/news">Read business news</Link></Note>}
    </div>
  );
}
let lastSeen = 0; // coming back from Discuss or another tab carries on where you were
let wantSound = true;

const Note = ({ title, text, children }: { title: string; text: string; children: React.ReactNode }) => (
  <div className="st__note"><span className="logo">TSB<i /></span><p className="h2">{title}</p><p className="small">{text}</p>{children}</div>
);

const Links = ({ title, list }: { title: string; list?: { name: string; url: string }[] }) => (list?.length
  ? <p className="st__cred"><b>{title}:</b> {list.map((f, n) => <span key={f.url}>{n > 0 && '; '}<a href={f.url} target="_blank" rel="noopener noreferrer">{f.name}</a></span>)}</p> : null);

function Feed({ list, startId, change }: { list: Video[]; startId: number; change: (id: number, p: Partial<Video>) => void }) {
  const { toast } = useApp();
  const nav = useNavigate();
  const box = useRef<HTMLDivElement>(null);
  const slots = useRef<(HTMLDivElement | null)[]>([]);
  // Three video elements move along the feed (previous, current, next). Reusing them keeps memory flat, and on
  // iPhone an element that was once allowed to play sound stays allowed.
  const pool = useRef<HTMLVideoElement[]>([]);
  const [at, setAt] = useState(() => Math.max(0, list.findIndex((v) => v.id === startId)));
  const atRef = useRef(at);
  const [muted, setMuted] = useState(!wantSound);
  const [blocked, setBlocked] = useState(false); // the browser refused sound until a tap
  const [paused, setPaused] = useState(reducedMotion());
  const pausedRef = useRef(paused);
  const [state, setState] = useState({ t: 0, d: 0, wait: false, failed: false });
  const [open, setOpen] = useState(false); // full caption
  const [burst, setBurst] = useState(0);
  const tap = useRef<number | undefined>(undefined);
  const current = useCallback(() => pool.current.find((v) => v.dataset.i === String(atRef.current)), []);

  const play = useCallback((v: HTMLVideoElement) => {
    v.muted = !wantSound;
    v.play().catch((e: Error) => {
      if (e.name !== 'NotAllowedError' || v !== current()) return;
      if (v.muted) { pausedRef.current = true; setPaused(true); return; } // Low Power Mode on iPhone: wait for a tap
      v.muted = true; setMuted(true); setBlocked(true);
      v.play().catch(() => { pausedRef.current = true; setPaused(true); });
    });
  }, [current]);

  useLayoutEffect(() => { const b = box.current!; b.scrollTop = atRef.current * b.clientHeight; }, []);

  useEffect(() => {
    if (pool.current.length) return;
    pool.current = [0, 1, 2].map(() => {
      const v = document.createElement('video');
      v.playsInline = true; v.loop = true; v.tabIndex = -1;
      v.setAttribute('aria-hidden', 'true');
      const on = (e: Event) => {
        if (e.type === 'loadedmetadata') v.classList.toggle('wide', v.videoWidth > v.videoHeight);
        if (v !== current()) return;
        if (e.type === 'timeupdate') warm(v, pool.current.find((n) => n.dataset.i === String(atRef.current + 1)));
        setState((s) => ({ t: v.currentTime, d: v.duration || 0, wait: e.type === 'waiting' || (s.wait && e.type !== 'playing' && e.type !== 'timeupdate'), failed: e.type === 'error' }));
      };
      ['loadedmetadata', 'timeupdate', 'waiting', 'playing', 'error'].forEach((n) => v.addEventListener(n, on));
      return v;
    });
  }, [current]);

  // Put a player in the current story and its neighbours, and play only the current one.
  const ids = list.map((v) => v.id).join();
  useEffect(() => {
    atRef.current = at;
    setOpen(false);
    setState({ t: 0, d: 0, wait: false, failed: false });
    if (list[at]) {
      lastSeen = list[at].id;
      // Keep the address on the story in view, so Back and reload return to it.
      if (location.pathname.startsWith('/discover/stories')) history.replaceState(history.state, '', `/discover/stories/${lastSeen}${location.search}`);
    }
    pool.current.forEach((v) => { if (v.dataset.i !== String(at)) v.pause(); });
    for (const i of [at, at + 1, at - 1]) {
      const slot = slots.current[i], item = list[i];
      if (!slot || !item) continue;
      const v = pool.current[i % 3];
      if (v.dataset.i !== String(i) || v.dataset.src !== item.video_url) {
        v.dataset.i = String(i); v.dataset.src = item.video_url;
        v.preload = i === at ? 'auto' : 'metadata'; // neighbours load just enough to start, to spare data
        v.poster = item.image_url;
        v.src = item.video_url;
      }
      if (v.parentElement !== slot) slot.append(v);
      if (i === at) { v.preload = 'auto'; if (v.readyState) v.currentTime = 0; if (!reducedMotion()) { pausedRef.current = false; setPaused(false); play(v); } }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [at, ids, play]);

  useEffect(() => {
    const vis = () => { const v = current(); if (!v) return; if (document.hidden) v.pause(); else if (!pausedRef.current) play(v); };
    // A rotated phone or resized window keeps the same story in view.
    const size = () => { const b = box.current; if (b) b.scrollTop = atRef.current * b.clientHeight; };
    document.addEventListener('visibilitychange', vis); addEventListener('resize', size);
    return () => {
      document.removeEventListener('visibilitychange', vis); removeEventListener('resize', size);
      clearTimeout(tap.current);
      pool.current.forEach((v) => v.pause());
    };
  }, [current, play]);

  const go = (i: number) => box.current?.scrollTo({ top: Math.max(0, Math.min(list.length, i)) * box.current.clientHeight, behavior: reducedMotion() ? 'auto' : 'smooth' });
  const sound = (on: boolean) => {
    wantSound = on; setMuted(!on); setBlocked(false);
    pool.current.forEach((v) => { v.muted = !on; if (on && v !== current() && v.src) v.load(); }); // load() inside the tap lets the next ones play with sound
    const v = current();
    if (on && v && !pausedRef.current) play(v);
  };
  const toggle = () => {
    const v = current();
    if (!v) return;
    if (blocked) return sound(true);
    pausedRef.current = !pausedRef.current; setPaused(pausedRef.current);
    if (pausedRef.current) v.pause(); else play(v);
  };
  const like = async (v: Video, on = !v.liked) => {
    if (on === v.liked) return;
    change(v.id, { liked: on, likes: Math.max(0, v.likes + (on ? 1 : -1)) });
    await mark('content_likes', v.id, on).catch(() => { change(v.id, { liked: v.liked, likes: v.likes }); toast('Couldn’t save your like. Try again.'); });
  };
  const save = async (v: Video) => {
    change(v.id, { saved: !v.saved });
    try { await mark('content_saves', v.id, !v.saved); toast(v.saved ? 'Removed from Saved.' : 'Saved. Find it under Saved, at the top.'); } catch { change(v.id, { saved: v.saved }); toast('Couldn’t save it. Try again.'); }
  };
  const onTap = (v: Video) => {
    if (tap.current) { clearTimeout(tap.current); tap.current = undefined; setBurst(Date.now()); like(v, true); return; }
    tap.current = window.setTimeout(() => { tap.current = undefined; toggle(); }, 240);
  };
  const keys = (e: Key) => {
    if ((e.target as HTMLElement).tagName === 'INPUT') return;
    const k = e.key.toLowerCase();
    if (k === 'arrowdown' || k === 'pagedown') go(at + 1);
    else if (k === 'arrowup' || k === 'pageup') go(at - 1);
    else if (k === 'm') sound(muted);
    else if (k === 'l' && list[at]) like(list[at]);
    else return;
    e.preventDefault();
  };
  useEffect(() => { box.current?.focus({ preventScroll: true }); }, []);

  return (
    <>
      <div className="st__feed" ref={box} tabIndex={0} role="feed" aria-label="Business stories" onKeyDown={keys}
        onScroll={(e) => { const b = e.currentTarget; const i = Math.round(b.scrollTop / b.clientHeight); if (i !== atRef.current) { atRef.current = i; setAt(i); } }}>
        {list.map((v, i) => {
          const on = i === at;
          return (
            <article className="st__s" key={v.id} aria-label={v.title} aria-posinset={i + 1} aria-setsize={list.length} inert={!on}>
              <div className={open && on ? 'st__frame st__frame--open' : 'st__frame'}>
                {v.image_url && <img className="st__cover" src={v.image_url} alt="" loading={Math.abs(i - at) < 2 ? 'eager' : 'lazy'} />}
                <div className="st__v" ref={(el) => { slots.current[i] = el; }} />
                <button className="st__tap" aria-label={paused ? 'Play' : 'Pause'} onClick={(e) => (e.detail === 0 ? toggle() : onTap(v))} />
                {on && paused && <span className="st__play"><Icon n="play" s={34} /></span>}
                {on && state.wait && !paused && <span className="st__wait" role="status"><span className="sr">Loading</span></span>}
                {on && state.failed && <p className="st__fail" role="alert">This video didn’t load. Swipe up for the next one.</p>}
                {on && burst > 0 && <span className="st__burst" key={burst}><Icon n="heart" s={84} /></span>}
                {on && blocked && <button className="st__pill" onClick={() => sound(true)}><Icon n="mute" s={16} />Tap for sound</button>}
                <div className="st__cap">
                  <p className="k k--gold">{v.meta.topic || 'Business story'}</p>
                  <h2 className="st__t">{v.title}</h2>
                  {(v.summary || v.credits) && (
                    <div className={open && on ? 'st__sum st__sum--open' : 'st__sum'}>
                      {v.summary}
                      {open && on && <>
                        <Links title="Interviews and podcasts" list={v.excerpts} />
                        {v.credits && <p className="st__cred">{v.credits}</p>}
                        <Links title="Photo pages" list={v.footage} />
                      </>}
                    </div>
                  )}
                  <div className="st__links">
                    {(v.summary.length > 80 || v.credits) && <button onClick={() => setOpen(!open)} aria-expanded={open && on}>{open && on ? 'Less' : 'More'}</button>}
                    {/^https:\/\//.test(v.link) && <a href={v.link} target="_blank" rel="noopener noreferrer">Read more</a>}
                  </div>
                </div>
                <div className="st__bar">
                  <input type="range" aria-label="Position" aria-valuetext={`${clock(state.t)} of ${clock(state.d)}`} min={0} max={on && state.d ? state.d : 1} step={0.1} value={on ? state.t : 0}
                    style={{ ['--p' as string]: `${on && state.d ? (state.t / state.d) * 100 : 0}%` }}
                    onChange={(e) => { const el = current(); const t = Number(e.target.value); if (el) { el.currentTime = t; setState((s) => ({ ...s, t })); } }} />
                </div>
              </div>
              <div className="st__acts">
                <button aria-pressed={v.liked} aria-label={v.liked ? 'Unlike' : 'Like'} onClick={() => like(v)}><span><Icon n="heart" s={26} /></span>{v.likes ? short(v.likes) : 'Like'}</button>
                <button aria-pressed={v.saved} aria-label={v.saved ? 'Remove from Saved' : 'Save'} onClick={() => save(v)}><span><Icon n="bookmark" s={24} /></span>{v.saved ? 'Saved' : 'Save'}</button>
                <button onClick={() => nav('/community/new', { state: { about: v.title } })}><span><Icon n="reply" s={24} /></span>Discuss</button>
                <button onClick={async () => { if (await share({ title: v.title, url: `${location.origin}/s/${v.id}` }) === 'copied') toast('Link copied. Anyone can watch it.'); }}><span><Icon n="share" s={24} /></span>Share</button>
                <button aria-label={muted ? 'Turn sound on' : 'Turn sound off'} onClick={() => sound(muted)}><span><Icon n={muted ? 'mute' : 'sound'} s={24} /></span>{muted ? 'Muted' : 'Sound'}</button>
              </div>
            </article>
          );
        })}
        <div className="st__s" inert={at < list.length}>
          <Note title="You’re all caught up." text="New stories land here as soon as they’re out."><button className="btn btn--fill" onClick={() => go(0)}>Watch from the start</button><Link className="btn" to="/discover/news">Read business news</Link></Note>
        </div>
      </div>
      <div className="st__nav">
        <button className="iconbtn" aria-label="Previous story" disabled={at === 0} onClick={() => go(at - 1)}><Icon n="up" /></button>
        <button className="iconbtn" aria-label="Next story" disabled={at >= list.length} onClick={() => go(at + 1)}><Icon n="down" /></button>
      </div>
    </>
  );
}
