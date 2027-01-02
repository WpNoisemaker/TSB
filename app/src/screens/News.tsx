// Business news from top sources: one row per story, with every outlet covering it behind "Full coverage".
// Articles open on the publisher's own site.
import { useState } from 'react';
import { news } from '../lib/data';
import type { NewsStory } from '../lib/types';
import { ago } from '../lib/format';
import { Bar, Empty, ErrorNote, Icon, Sheet, Skeleton, useLoad } from '../ui/kit';

const TOPICS = ['Top', 'Nigeria', 'Africa', 'World', 'Markets', 'Tech'];
const LATEST = 25;

/** Publishers' pictures sometimes vanish or refuse to load: show nothing rather than a broken image. */
function Pic({ src, cls }: { src: string; cls: string }) {
  const [ok, setOk] = useState(!!src);
  return ok ? <img className={cls} src={src} alt="" loading="lazy" referrerPolicy="no-referrer" onError={() => setOk(false)} /> : null;
}
const Meta = ({ s }: { s: { source: string; date: string } }) => <span className="nw__src"><b>{s.source}</b> · {ago(s.date)}</span>;

export function NewsRow({ s, lead }: { s: NewsStory; lead?: boolean }) {
  const [open, setOpen] = useState(false);
  return (
    <article className={lead ? 'nw nw--lead' : 'nw'}>
      <a className="nw__a" href={s.link} target="_blank" rel="noopener noreferrer">
        {lead && <Pic src={s.image} cls="cover" />}
        <span className="list__main">
          <Meta s={s} />
          <span className={lead ? 'h2 nw__t' : 'list__t nw__t'}>{s.title}</span>
          {lead && s.summary && <span className="small nw__sum">{s.summary}</span>}
        </span>
        {!lead && <Pic src={s.image} cls="thumb" />}
      </a>
      {s.more.length > 0 && (
        <button className="nw__more" onClick={() => setOpen(true)}>
          <Icon n="news" s={16} /><span>Full coverage · {s.more.length + 1} sources</span><Icon n="chev" s={14} />
        </button>
      )}
      <Sheet open={open} onClose={() => setOpen(false)} label="Full coverage">
        <p className="k">Full coverage · {s.more.length + 1} sources</p>
        <div className="list" style={{ marginTop: 6 }}>
          {[s, ...s.more].map((i) => (
            <a key={i.link} href={i.link} target="_blank" rel="noopener noreferrer">
              <span className="list__main"><Meta s={i} /><span className="list__t nw__t">{i.title}</span></span><Icon n="chev" s={18} />
            </a>
          ))}
        </div>
        <button className="btn btn--block" style={{ marginTop: 14 }} onClick={() => setOpen(false)}>Close</button>
      </Sheet>
    </article>
  );
}

export function NewsPage() {
  const [topic, setTopic] = useState('Top');
  const [q, setQ] = useState('');
  const [max, setMax] = useState(LATEST);
  const { data, error, reload, setData } = useLoad(() => news());
  const [busy, setBusy] = useState(false);
  const refresh = async () => { setBusy(true); try { setData(await news(true)); } catch { /* keep what's on screen */ } finally { setBusy(false); } };
  const find = q.trim().toLowerCase();
  const list = (data?.stories || []).filter((s) => (find
    ? [s, ...s.more].some((i) => `${i.title} ${i.source}`.toLowerCase().includes(find)) || s.summary.toLowerCase().includes(find)
    : topic === 'Top' || s.topics.includes(topic)));
  return (
    <div className="screen">
      <Bar title="Business news" back="/discover" right={<button className="bar__btn" aria-label="Refresh" disabled={busy} onClick={refresh}><Icon n="refresh" /></button>} />
      <label className="nw__find"><Icon n="search" s={18} /><span className="sr">Search business news</span>
        <input type="search" placeholder="Search headlines or a source" value={q} onChange={(e) => { setQ(e.target.value); setMax(LATEST); }} />
      </label>
      {!find && <div className="chips" style={{ marginTop: 10 }}>
        {TOPICS.map((t) => <button key={t} className="chip" aria-pressed={t === topic} onClick={() => { setTopic(t); setMax(LATEST); }}>{t}</button>)}
      </div>}
      {!data ? (error ? <ErrorNote error={error} retry={reload} /> : <Skeleton />) : <>
        <div className="nw__list">{list.slice(0, max).map((s, i) => <NewsRow key={s.id} s={s} lead={!find && i === 0 && !!s.image} />)}</div>
        {!list.length && <Empty title={find ? `Nothing on “${q.trim()}” right now.` : `No ${topic} stories right now.`}><button className="btn" onClick={() => { setQ(''); setTopic('Top'); }}>Show top stories</button></Empty>}
        {list.length > max && <button className="btn btn--block" style={{ marginTop: 16 }} onClick={() => setMax(max + LATEST)}>Show more</button>}
        <p className="tiny" style={{ marginTop: 16 }}>From {data.sources.join(', ')}. Updated {ago(data.updated)}. Articles open on the publisher’s site, and some need a subscription.</p>
      </>}
    </div>
  );
}
