// TSB Admin (app.tsbcard.ng/admin): the owner and the TSB team run the product from here.
// What each person sees depends on their role; the server checks the role again on every call.
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Link, NavLink, Navigate, Route, Routes, useLocation, useNavigate, useParams } from 'react-router-dom';
import { auth, server, uploadStoryFile, DEMO } from '../lib/data';
import { ago, naira } from '../lib/format';
import { Empty, ErrorNote, Field, Icon, Seg, Sheet, Skeleton, Switch, useAction, useLoad, useToast } from '../ui/kit';

type Row = Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any
type Me = { email: string; name: string; role: string; screens: string[]; wpAdmin: string };

const api = <T = Row,>(a: string, body: Row = {}) => server<T>('admin', { a, ...body });

const SCREENS: Record<string, [string, string]> = {
  overview: ['Overview', 'chart'], users: ['Users & cards', 'people'], content: ['Content', 'book'], coins: ['Coins', 'wallet'],
  therapy: ['Therapy', 'heart'], community: ['Community', 'flag'], affiliates: ['Affiliates', 'link'], team: ['Team', 'lock'],
};
const ROLE_LABEL: Record<string, string> = { owner: 'Owner', admin: 'Admin', content: 'Content', support: 'Support', finance: 'Finance' };
const ROLE_HELP: Record<string, string> = {
  admin: 'Everything except Team',
  content: 'Content (videos included) and Community',
  support: 'Users & cards, Therapy and Community',
  finance: 'Coins and Affiliates',
};
const PACK_STATUSES = ['ordered', 'proof', 'approved', 'printing', 'shipped', 'delivered', 'active', 'cancelled'];
const KINDS: [string, string][] = [['video', 'Video'], ['news', 'News'], ['lesson', 'Lesson'], ['story', 'Story'], ['role', 'Role'], ['ad', 'Sponsored']];
const DAYS = ['', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
/** 'YYYY-MM-DD' as 'Fri 12 Dec'. */
const dayLabel = (d: string) => new Date(d + 'T12:00:00Z').toLocaleDateString('en-GB', { timeZone: 'UTC', weekday: 'short', day: 'numeric', month: 'short' });
const lagosDay = (plus = 0) => new Date(Date.now() + 3600e3 + plus * 864e5).toISOString().slice(0, 10);
/** What a therapist offers, in one line for the list. */
const availability = (t: Row) => {
  const today = lagosDay();
  const weekly = (t.slots || []).map((s: Row) => `${DAYS[s.day]} ${s.start}`).join(', ');
  const dated = (t.dates || []).filter((s: Row) => s.date >= today).length;
  const off = (t.days_off || []).filter((d: string) => d >= today).length;
  const bits = [weekly, dated && `${dated} dated time${dated > 1 ? 's' : ''}`, off && `${off} day${off > 1 ? 's' : ''} off`].filter(Boolean);
  return bits.join(' · ') || 'No times yet';
};
const hasTimes = (t: Row) => (t.slots || []).length > 0 || (t.dates || []).some((s: Row) => s.date >= lagosDay());
const when = (s: string) => new Date(s).toLocaleString('en-GB', { timeZone: 'Africa/Lagos', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });

export default function Admin() {
  const [state, setState] = useState<'loading' | 'out' | 'in'>('loading');
  const [me, setMe] = useState<Me | null>(null);
  const [err, setErr] = useState('');
  const { msg, show } = useToast();
  const links = useRef<HTMLDivElement>(null);
  const { pathname } = useLocation();
  // On phones the menu scrolls sideways: keep the open screen in view.
  useEffect(() => { links.current?.querySelector('.active')?.scrollIntoView({ block: 'nearest', inline: 'center' }); }, [pathname, me]);

  useEffect(() => {
    const check = async () => {
      const s = await auth.session();
      if (!s) { setState('out'); setMe(null); return; }
      try { setMe(await api<Me>('whoami')); setErr(''); } catch (e) { setErr((e as Error).message); }
      setState('in');
    };
    check();
    return auth.onChange(check);
  }, []);

  useEffect(() => { document.body.style.background = 'var(--bg)'; document.title = 'TSB Admin'; }, []);

  if (state === 'loading') return <div className="app adm"><main className="adm__main"><Skeleton /></main></div>;
  if (state === 'out') return <div className="app adm"><main className="adm__main adm__main--narrow"><SignIn /></main></div>;
  if (!me) {
    return (
      <div className="app adm"><main className="adm__main adm__main--narrow">
        <p className="k" style={{ marginTop: 48 }}>TSB Admin</p>
        <h1 className="h2" style={{ marginTop: 8 }}>No access</h1>
        <p className="small" style={{ marginTop: 10 }}>{err || 'This account isn’t on the TSB team.'} Ask the owner to add your email under Team.</p>
        <div className="btns btns--2" style={{ marginTop: 24 }}>
          <button className="btn" onClick={() => auth.signOut()}>Sign out</button>
          <a className="btn btn--fill" href="/">Open the app</a>
        </div>
      </main></div>
    );
  }

  const can = (s: string) => me.screens.includes(s);
  return (
    <div className="app adm">
      <nav className="adm__nav" aria-label="Admin">
        <div className="adm__brand"><span className="logo">TSB<i /></span><span className="k">Admin</span></div>
        <div className="adm__links" ref={links}>
          {me.screens.map((s) => (
            <NavLink key={s} to={`/admin/${s}`}><Icon n={SCREENS[s][1]} s={18} />{SCREENS[s][0]}</NavLink>
          ))}
          <a href={`${me.wpAdmin}edit.php?post_type=shop_order`} target="_blank" rel="noopener"><Icon n="box" s={18} />Orders ↗</a>
          <a href={`${me.wpAdmin}options-general.php?page=tsb`} target="_blank" rel="noopener"><Icon n="gear" s={18} />Prices ↗</a>
        </div>
        <div className="adm__who">
          <span className="tiny">{me.email}</span>
          <span className="adm__role">{ROLE_LABEL[me.role]}{DEMO ? ' · demo' : ''}</span>
          <button className="u tiny" onClick={() => auth.signOut()}>Sign out</button>
        </div>
      </nav>
      <main className="adm__main">
        <Routes>
          <Route path="overview" element={<Overview />} />
          {can('users') && <Route path="users" element={<Users />} />}
          {can('users') && <Route path="users/:id" element={<UserDetail toast={show} />} />}
          {can('content') && <Route path="content" element={<Content toast={show} />} />}
          {can('coins') && <Route path="coins" element={<Coins toast={show} />} />}
          {can('therapy') && <Route path="therapy" element={<Therapy toast={show} />} />}
          {can('community') && <Route path="community" element={<Community toast={show} />} />}
          {can('affiliates') && <Route path="affiliates" element={<Affiliates toast={show} />} />}
          {can('team') && <Route path="team" element={<Team toast={show} />} />}
          <Route path="*" element={<Navigate to="/admin/overview" replace />} />
        </Routes>
      </main>
      {msg && <div className="toast" role="status">{msg}</div>}
    </div>
  );
}

type Toast = { toast: (s: string) => void };

function Head({ title, sub, right }: { title: string; sub?: string; right?: ReactNode }) {
  return (
    <header className="adm__head">
      <div><h1 className="h2">{title}</h1>{sub && <p className="small" style={{ marginTop: 6 }}>{sub}</p>}</div>
      {right}
    </header>
  );
}

// ---------- Sign in ----------
// The owner signs in with email + password. Team members, who may have no password,
// can switch to an email code instead. Either way the role is checked on the server.
function SignIn() {
  const linkError = (useLocation().state as { linkError?: string } | null)?.linkError;
  const [mode, setMode] = useState<'password' | 'code'>('password');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [code, setCode] = useState('');
  const [sent, setSent] = useState(false);
  const { busy, err, run } = useAction();
  return (
    <form style={{ marginTop: 56 }} onSubmit={(e) => {
      e.preventDefault();
      run(async () => {
        if (mode === 'password') await auth.signInWithPassword(email.trim(), password);
        else if (!sent) { await auth.sendCode(email.trim(), true); setSent(true); }
        else await auth.verifyCode(email.trim(), code.trim());
      });
    }}>
      <p className="k">TSB Admin</p>
      <h1 className="h2" style={{ marginTop: 8 }}>Sign in</h1>
      <p className="small" style={{ margin: '10px 0 24px' }}>
        {mode === 'password' ? 'Sign in with your email and password.'
          : sent ? `We sent a code to ${email}.`
          : 'We’ll email you a code.'}
      </p>
      {mode === 'password'
        ? <>
            <Field label="Email"><input type="email" autoComplete="email" required value={email} onChange={(e) => setEmail(e.target.value)} /></Field>
            <Field label="Password"><input type="password" autoComplete="current-password" required value={password} onChange={(e) => setPassword(e.target.value)} /></Field>
          </>
        : !sent
          ? <Field label="Email"><input type="email" autoComplete="email" required value={email} onChange={(e) => setEmail(e.target.value)} /></Field>
          : <Field label="Code"><input inputMode="numeric" autoComplete="one-time-code" required value={code} onChange={(e) => setCode(e.target.value.replace(/\D/g, '').slice(0, 10))} /></Field>}
      {(err || (!sent && linkError)) && <p className="err" role="alert">{err || linkError}</p>}
      <button className="btn btn--fill btn--block" style={{ marginTop: 20 }} disabled={busy}>{busy ? 'One moment' : mode === 'code' && !sent ? 'Email me a code' : 'Sign in'}</button>
      {mode === 'password'
        ? <button type="button" className="btn btn--ghost btn--block" onClick={() => { setMode('code'); setSent(false); setCode(''); }}>Email me a code instead</button>
        : <button type="button" className="btn btn--ghost btn--block" onClick={() => { setMode('password'); setSent(false); setCode(''); }}>Use a password instead</button>}
    </form>
  );
}

// ---------- Overview ----------
function Overview() {
  const { data, error, reload } = useLoad(() => api('overview'));
  if (!data) return <><Head title="Overview" />{error ? <ErrorNote error={error} retry={reload} /> : <Skeleton />}</>;
  const stat = (n: number | string, label: string, to?: string) => {
    const inner = <><b>{typeof n === 'number' ? n.toLocaleString('en-NG') : n}</b><span>{label}</span></>;
    return to ? <Link className="tile stat" to={to}>{inner}</Link> : <div className="tile stat">{inner}</div>;
  };
  return (
    <>
      <Head title="Overview" sub="The whole product at a glance." />
      <div className="adm__stats">
        {stat(data.people, 'Cardholders')}
        {stat(data.premium, 'On Premium')}
        {stat(data.fresh, 'Joined this week')}
        {stat(`${data.opened}/${data.cards}`, 'Cards opened at least once')}
        {stat(data.views, 'Page views, last 7 days')}
        {stat(data.coins, 'Coins held by members')}
        {stat(naira(data.coinSales), 'Coin sales, last 30 days')}
        {stat(data.sessions, 'Therapy sessions ahead')}
        {stat(data.reports, 'Community reports open')}
      </div>
      <section className="sec">
        <div className="sec__h"><span className="k">Packs by status</span></div>
        <ul className="list">
          {PACK_STATUSES.filter((s) => data.packs[s]).map((s) => (
            <li key={s}><span className="list__main"><span className="list__t" style={{ textTransform: 'capitalize' }}>{s}</span></span><span className="list__end">{data.packs[s]}</span></li>
          ))}
          {!Object.keys(data.packs).length && <li><span className="small">No packs yet.</span></li>}
        </ul>
      </section>
      {data.paused > 0 && <p className="small" style={{ marginTop: 16 }}>{data.paused} account{data.paused === 1 ? ' is' : 's are'} paused.</p>}
    </>
  );
}

// ---------- Users & cards ----------
function Users() {
  const [q, setQ] = useState('');
  const [term, setTerm] = useState('');
  useEffect(() => { const t = setTimeout(() => setTerm(q), 300); return () => clearTimeout(t); }, [q]);
  const { data, error, reload } = useLoad(() => api('users', { q: term }), [term]);
  return (
    <>
      <Head title="Users & cards" sub="Search by name, email, handle or company." />
      <input className="adm__search" type="search" placeholder="Search" aria-label="Search users" value={q} onChange={(e) => setQ(e.target.value)} />
      {error && <ErrorNote error={error} retry={reload} />}
      {!data && !error && <Skeleton />}
      {data && (data.users.length ? (
        <div className="list" style={{ marginTop: 8 }}>
          {data.users.map((u: Row) => (
            <Link key={u.id} to={`/admin/users/${u.id}`}>
              <span className="list__main"><span className="list__t">{u.name || 'No name yet'}{u.paused && <span className="adm__tag">Paused</span>}</span><span className="list__s">{[u.email, u.org].filter(Boolean).join(' · ')}</span></span>
              <span className="list__end"><span className={`adm__tier adm__tier--${u.tier}`}>{u.tier}</span><br />{ago(u.created_at)}</span>
            </Link>
          ))}
        </div>
      ) : <Empty title="Nobody matches that search." />)}
    </>
  );
}

function UserDetail({ toast }: Toast) {
  const { id = '' } = useParams();
  const { data, error, reload } = useLoad(() => api('user', { id }), [id]);
  const { busy, err, run } = useAction();
  const [mins, setMins] = useState('');
  useEffect(() => { if (data) setMins(String(data.profile.therapy_minutes)); }, [data]);
  if (!data) return <><Head title="User" />{error ? <ErrorNote error={error} retry={reload} /> : <Skeleton />}</>;
  const p = data.profile;
  const save = (patch: Row, done: string) => run(async () => { await api('user-save', { id, ...patch }); toast(done); await reload(); });
  return (
    <>
      <Link to="/admin/users" className="small u">← All users</Link>
      <Head title={p.name || 'No name yet'} sub={[p.title, p.org, p.city].filter(Boolean).join(' · ')} />
      <div className="tile adm__kv">
        <span>Sign-in email</span><b>{p.email || '—'}</b>
        <span>TSB email</span><b>{p.email_handle ? `${p.email_handle}@tsbcard.ng` : '—'}</b>
        <span>Phone</span><b>{p.phone || '—'}</b>
        <span>Joined</span><b>{when(p.created_at)}</b>
        <span>Page last saved</span><b>{data.pageUpdated ? ago(data.pageUpdated) : 'Not yet'}</b>
        <span>Coins</span><b>{data.balance.toLocaleString('en-NG')}</b>
      </div>

      <section className="sec">
        <div className="sec__h"><span className="k">Plan and access</span></div>
        <div className="pill-row"><span style={{ flex: 1 }}>Tier</span><div style={{ width: 220 }}><Seg value={p.tier} options={[['pro', 'Pro'], ['premium', 'Premium']]} onChange={(v) => save({ tier: v }, `Now on ${v === 'pro' ? 'Pro' : 'Premium'}.`)} /></div></div>
        <div className="pill-row"><span style={{ flex: 1 }}>Pause account<br /><span className="tiny">Their cards show “not available” until you switch this off.</span></span><Switch on={!!p.paused} label="Pause account" onChange={(v) => save({ paused: v }, v ? 'Paused. Their cards no longer open.' : 'Unpaused.')} /></div>
        <div className="pill-row">
          <span style={{ flex: 1 }}>Therapy minutes a month</span>
          <input style={{ width: 90 }} inputMode="numeric" value={mins} onChange={(e) => setMins(e.target.value.replace(/\D/g, ''))} aria-label="Therapy minutes a month" />
          <button className="btn btn--sm" disabled={busy || mins === String(p.therapy_minutes)} onClick={() => save({ therapy_minutes: Number(mins) }, 'Therapy time saved.')}>Save</button>
        </div>
        {err && <p className="err" role="alert">{err}</p>}
      </section>

      <section className="sec">
        <div className="sec__h"><span className="k">Packs</span></div>
        {data.packs.length ? data.packs.map((k: Row) => (
          <div key={k.id} className="pill-row" style={{ flexWrap: 'wrap', padding: '10px 0' }}>
            <span style={{ flex: 1, minWidth: 200 }}>
              <b>TSB {k.tier === 'premium' ? 'Premium' : 'Pro'} · {k.size} cards</b><br />
              <span className="tiny">{k.opened} of {k.total} opened · ordered {ago(k.created_at)}{k.woo_order ? <> · <a className="u" href={data.wooUrl + k.woo_order} target="_blank" rel="noopener">order #{k.woo_order}</a></> : null}</span>
            </span>
            <select aria-label="Pack status" value={k.status} onChange={(e) => run(async () => { await api('pack-save', { id: k.id, status: e.target.value }); toast('Pack status saved.'); await reload(); })}>
              {PACK_STATUSES.map((s) => <option key={s} value={s}>{s}</option>)}
            </select>
          </div>
        )) : <p className="small" style={{ padding: '12px 0' }}>No packs on this account.</p>}
      </section>

      <section className="sec">
        <div className="sec__h"><span className="k">Recent coins</span></div>
        <ul className="list">
          {data.coins.map((c: Row, i: number) => (
            <li key={i}><span className="list__main"><span className="list__t">{c.reason}</span><span className="list__s">{ago(c.created_at)}</span></span><span className="list__end" style={{ color: c.amount < 0 ? 'var(--red, #B3261E)' : undefined }}>{c.amount > 0 ? '+' : ''}{c.amount}</span></li>
          ))}
          {!data.coins.length && <li><span className="small">No coins yet.</span></li>}
        </ul>
      </section>
    </>
  );
}

// ---------- Content: business story videos, lessons, stories, roles, sponsored ----------
const blank = (kind = 'video'): Row => ({ kind, title: '', summary: '', image_url: '', audio_url: '', link: '', partner: '', body: '', published: true, meta: {} });

function Content({ toast }: Toast) {
  const [kind, setKind] = useState('video');
  const [edit, setEdit] = useState<Row | null>(null);
  const [eps, setEps] = useState<Row | null>(null);
  const { data, error, reload } = useLoad(() => api('content'));
  const rows = (data?.content || []).filter((c: Row) => c.kind === kind);
  return (
    <>
      <Head title="Content" sub="What members see in Discover. Sponsored posts show to Pro only." right={<button className="btn btn--sm btn--fill" onClick={() => setEdit(blank(kind))}><Icon n="plus" s={16} />Add</button>} />
      <div className="chips" role="group" aria-label="Type">{KINDS.map(([k, l]) => <button key={k} className="chip" aria-pressed={k === kind} onClick={() => setKind(k)}>{l}</button>)}</div>
      {error && <ErrorNote error={error} retry={reload} />}
      {!data && !error && <Skeleton />}
      {data && (rows.length ? (
        <div className="list" style={{ marginTop: 8 }}>
          {rows.map((c: Row) => (
            <button key={c.id} onClick={() => setEdit({ ...c })}>
              <span className="list__main"><span className="list__t">{c.title}{c.published === false && <span className="adm__tag">Draft</span>}</span><span className="list__s">{c.partner ? `${c.partner} · ` : ''}{c.summary}</span></span>
              <span className="list__end">{ago(c.created_at)}</span>
            </button>
          ))}
        </div>
      ) : <Empty title={`No ${KINDS.find(([k]) => k === kind)![1].toLowerCase()} posts yet.`}><button className="btn btn--sm" style={{ marginTop: 12 }} onClick={() => setEdit(blank(kind))}>Add the first one</button></Empty>)}
      {edit && <ContentEditor row={edit} close={() => setEdit(null)} episodes={(r) => { setEdit(null); setEps(r); }} saved={async (m) => { setEdit(null); toast(m); await reload(); }} />}
      {eps && <Episodes story={eps} close={() => setEps(null)} toast={toast} />}
    </>
  );
}

function ContentEditor({ row, close, saved, episodes }: { row: Row; close: () => void; saved: (m: string) => void; episodes: (r: Row) => void }) {
  const [r, setR] = useState<Row>(row);
  const { busy, err, run } = useAction();
  const [sending, setSending] = useState(false);
  const set = (k: string, v: unknown) => setR((x) => ({ ...x, [k]: v }));
  const meta = (k: string, v: unknown) => setR((x) => ({ ...x, meta: { ...(x.meta || {}), [k]: v } }));
  const chapters = (r.meta?.chapters || []).map((c: Row) => `${Math.floor(c.at / 60)}:${String(c.at % 60).padStart(2, '0')} ${c.t}`).join('\n');
  const parseChapters = (s: string) => s.split('\n').map((l) => l.match(/^(\d+):(\d\d)\s+(.+)$/)).filter(Boolean).map((m) => ({ at: Number(m![1]) * 60 + Number(m![2]), t: m![3] }));
  return (
    <Sheet open onClose={close} label="Edit content">
      <h2 className="h3">{r.id ? 'Edit' : 'Add'} {KINDS.find(([k]) => k === r.kind)?.[1].toLowerCase()}</h2>
      <div style={{ marginTop: 16 }}>
        <Field label="Title"><input value={r.title} onChange={(e) => set('title', e.target.value)} /></Field>
        <Field label={r.kind === 'video' ? 'Caption' : 'Summary'}><textarea rows={3} value={r.summary} onChange={(e) => set('summary', e.target.value)} /></Field>
        {r.kind === 'video' && <>
          <Field label="Topic" hint="One or two words above the title, like Founders or Money."><input maxLength={24} value={r.meta?.topic || ''} onChange={(e) => meta('topic', e.target.value)} /></Field>
          <VideoFile r={r} set={set} meta={meta} sending={setSending} />
        </>}
        {r.kind === 'news' && <>
          <Field label="Article" hint="Members read it in the app. Leave it empty to send them straight to the source link."><textarea rows={10} value={r.body || ''} onChange={(e) => set('body', e.target.value)} /></Field>
          <Field label="Topic"><select value={r.meta?.topic || ''} onChange={(e) => meta('topic', e.target.value)}><option value="">Top stories only</option>{['Nigeria', 'Africa', 'World', 'Markets', 'Tech'].map((t) => <option key={t}>{t}</option>)}</select></Field>
          <Field label="Source name (optional)" hint="Shown above the headline. Leave it empty to show TSB."><input maxLength={60} value={r.partner} onChange={(e) => set('partner', e.target.value)} /></Field>
          <PictureFile r={r} set={set} sending={setSending} />
        </>}
        <Field label={r.kind === 'video' ? 'Cover link' : 'Image link'} hint={r.kind === 'video' ? 'Filled in from the video. Paste another https:// link to change it.' : 'A https:// link to the picture.'}><input value={r.image_url} onChange={(e) => set('image_url', e.target.value)} /></Field>
        {r.kind === 'lesson' && <>
          <Field label="Audio link"><input value={r.audio_url} onChange={(e) => set('audio_url', e.target.value)} /></Field>
          <Field label="Minutes"><input inputMode="numeric" value={r.meta?.minutes || ''} onChange={(e) => meta('minutes', Number(e.target.value.replace(/\D/g, '')) || undefined)} /></Field>
          <Field label="Chapters" hint="One per line, like 2:30 Pricing your work"><textarea rows={4} defaultValue={chapters} onBlur={(e) => meta('chapters', parseChapters(e.target.value))} /></Field>
        </>}
        {r.kind === 'role' && <>
          <Field label="Company"><input value={r.meta?.org || ''} onChange={(e) => meta('org', e.target.value)} /></Field>
          <Field label="Place"><input value={r.meta?.place || ''} onChange={(e) => meta('place', e.target.value)} /></Field>
          <Field label="Type"><input placeholder="Full time" value={r.meta?.type || ''} onChange={(e) => meta('type', e.target.value)} /></Field>
        </>}
        {r.kind === 'ad' && <>
          <Field label="Partner"><input value={r.partner} onChange={(e) => set('partner', e.target.value)} /></Field>
          <Field label="Why members see this" hint="Shown under “Why am I seeing this?”"><input value={r.meta?.why || ''} onChange={(e) => meta('why', e.target.value)} /></Field>
        </>}
        {r.kind !== 'lesson' && <Field label={r.kind === 'video' ? 'Read more link (optional)' : r.kind === 'news' ? 'Source link' : 'Link'}><input value={r.link} onChange={(e) => set('link', e.target.value)} /></Field>}
        {r.kind === 'news' && <div className="pill-row"><span style={{ flex: 1 }}>Keep at the top of Business news</span><Switch on={!!r.meta?.pin} label="Keep at the top of Business news" onChange={(v) => meta('pin', v)} /></div>}
        <div className="pill-row"><span style={{ flex: 1 }}>Published</span><Switch on={r.published !== false} label="Published" onChange={(v) => set('published', v)} /></div>
      </div>
      {err && <p className="err" role="alert">{err}</p>}
      <div className="btns" style={{ marginTop: 16 }}>
        <button className="btn btn--fill" disabled={busy || sending} onClick={() => run(async () => { await api('content-save', { row: r }); saved('Saved. Members see it in Discover.'); })}>{busy ? 'Saving' : 'Save'}</button>
        {r.kind === 'story' && r.id && <button className="btn" onClick={() => episodes(r)}>Episodes</button>}
        {r.id && <button className="btn btn--ghost" disabled={busy} onClick={() => confirm(`Delete “${r.title}”? This can’t be undone.`) && run(async () => { await api('content-delete', { id: r.id }); saved('Deleted.'); })}>Delete</button>}
      </div>
    </Sheet>
  );
}

/** A cover from the video itself: the frame one second in, as a JPEG. Empty if the browser can't read the file. */
function readVideo(file: File) {
  return new Promise<{ cover: Blob | null; seconds: number; tall: boolean }>((done, fail) => {
    const v = document.createElement('video');
    const url = URL.createObjectURL(file);
    const end = (cover: Blob | null) => { clearTimeout(slow); URL.revokeObjectURL(url); done({ cover, seconds: Math.round(v.duration) || 0, tall: v.videoHeight >= v.videoWidth }); };
    const slow = setTimeout(() => end(null), 15000);
    v.muted = true; v.playsInline = true; v.preload = 'auto';
    v.onerror = () => { clearTimeout(slow); URL.revokeObjectURL(url); fail(new Error('This video won’t play in a browser. Export it as MP4 (H.264) and try again.')); };
    v.onloadeddata = () => { v.currentTime = Math.min(1, v.duration / 2 || 0); };
    v.onseeked = () => {
      const c = document.createElement('canvas');
      const k = Math.min(1, 720 / v.videoWidth);
      c.width = Math.round(v.videoWidth * k); c.height = Math.round(v.videoHeight * k);
      c.getContext('2d')!.drawImage(v, 0, 0, c.width, c.height);
      c.toBlob(end, 'image/jpeg', 0.82);
    };
    v.src = url;
  });
}

function PictureFile({ r, set, sending }: { r: Row; set: (k: string, v: unknown) => void; sending: (b: boolean) => void }) {
  const { busy, err, run } = useAction();
  const pick = (f?: File) => f && run(async () => { sending(true); try { set('image_url', await uploadStoryFile(f)); } finally { sending(false); } });
  return (
    <div className="field vid">
      {r.image_url && <img src={r.image_url} alt="" style={{ width: 108, aspectRatio: '4 / 3', objectFit: 'cover' }} />}
      <div><label className="btn btn--sm" style={{ position: 'relative' }}>{busy ? 'Uploading' : r.image_url ? 'Replace picture' : 'Choose picture'}
        <input type="file" accept="image/jpeg,image/png,image/webp" disabled={busy} onChange={(e) => { pick(e.target.files?.[0]); e.target.value = ''; }} />
      </label>{err && <p className="err" role="alert">{err}</p>}</div>
    </div>
  );
}

function VideoFile({ r, set, meta, sending }: { r: Row; set: (k: string, v: unknown) => void; meta: (k: string, v: unknown) => void; sending: (b: boolean) => void }) {
  const [pct, setPct] = useState(-1);
  const { err, run } = useAction();
  const [note, setNote] = useState('');
  const pick = (file?: File) => file && run(async () => {
    setNote('');
    if (!['video/mp4', 'video/webm'].includes(file.type)) throw new Error('Use an MP4 video. Most editing apps offer it under Export.');
    if (file.size > 50 * 1024 * 1024) throw new Error(`This file is ${Math.round(file.size / 1048576)} MB. Keep it under 50 MB: export at 720 × 1280.`);
    setPct(0); sending(true);
    try {
      const { cover, seconds, tall } = await readVideo(file);
      const url = await uploadStoryFile(file, setPct);
      if (cover) set('image_url', await uploadStoryFile(cover));
      set('video_url', url); meta('seconds', seconds);
      if (!tall) setNote('This video is wider than it is tall, so members see it with black bars. 9:16 fills the screen.');
    } finally { setPct(-1); sending(false); }
  });
  return (
    <div className="field">
      <span>Video</span>
      <div className="vid" style={{ marginTop: 0 }}>
        {r.video_url ? <video key={r.video_url} className="vid__p" src={r.video_url} poster={r.image_url || undefined} controls playsInline preload="metadata" /> : <div className="vid__p vid__p--none"><Icon n="video" s={26} /></div>}
        <div style={{ flex: 1, minWidth: 0 }}>
          <label className="btn btn--sm" style={{ position: 'relative' }}>{pct >= 0 ? `Uploading ${Math.round(pct * 100)}%` : r.video_url ? 'Replace video' : 'Choose video'}
            <input type="file" accept="video/mp4,video/webm" disabled={pct >= 0} onChange={(e) => { pick(e.target.files?.[0]); e.target.value = ''; }} />
          </label>
          {r.video_url && pct < 0 && <label className="btn btn--sm btn--ghost" style={{ position: 'relative' }}>Change cover
            <input type="file" accept="image/jpeg,image/png,image/webp" onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ''; if (f) run(async () => { sending(true); try { set('image_url', await uploadStoryFile(f)); } finally { sending(false); } }); }} />
          </label>}
          {pct >= 0 && <div className="meter meter--gold" role="progressbar" aria-label="Upload" aria-valuenow={Math.round(pct * 100)}><i style={{ width: `${pct * 100}%` }} /></div>}
          <p className="hint">MP4, upright (9:16), about two minutes. Export at 720 × 1280 and aim for under 10 MB, so it plays smoothly on mobile data (50 MB at most). The cover and length fill in by themselves.</p>
          {note && <p className="hint">{note}</p>}
          {err && <p className="err" role="alert">{err}</p>}
        </div>
      </div>
    </div>
  );
}

function Episodes({ story, close, toast }: { story: Row; close: () => void } & Toast) {
  const { data, reload } = useLoad(() => api('episodes', { story: story.id }), [story.id]);
  const [ep, setEp] = useState<Row | null>(null);
  const { busy, err, run } = useAction();
  const list: Row[] = data?.episodes || [];
  return (
    <Sheet open onClose={close} label="Episodes">
      <h2 className="h3">{story.title}</h2>
      <p className="tiny" style={{ marginTop: 4 }}>Episodes 1 and 2 are free. The rest cost 20 coins each.</p>
      {!ep ? <>
        <ul className="list" style={{ marginTop: 12 }}>
          {list.map((e) => <li key={e.id} onClick={() => setEp({ ...e })}><span className="list__main"><span className="list__t">{e.n}. {e.title}</span></span><Icon n="chev" s={16} /></li>)}
          {!list.length && <li><span className="small">No episodes yet.</span></li>}
        </ul>
        <button className="btn btn--fill btn--block" style={{ marginTop: 12 }} onClick={() => setEp({ story_id: story.id, n: (list.at(-1)?.n || 0) + 1, title: '', body: '' })}>Add episode</button>
      </> : <>
        <div style={{ marginTop: 12 }}>
          <Field label="Number"><input inputMode="numeric" value={ep.n} onChange={(e) => setEp({ ...ep, n: Number(e.target.value.replace(/\D/g, '')) || 1 })} /></Field>
          <Field label="Title"><input value={ep.title} onChange={(e) => setEp({ ...ep, title: e.target.value })} /></Field>
          <Field label="Text"><textarea rows={10} value={ep.body || ''} onChange={(e) => setEp({ ...ep, body: e.target.value })} /></Field>
        </div>
        {err && <p className="err" role="alert">{err}</p>}
        <div className="btns btns--2" style={{ marginTop: 12 }}>
          <button className="btn" onClick={() => setEp(null)}>Back</button>
          <button className="btn btn--fill" disabled={busy} onClick={() => run(async () => { await api('episode-save', { row: ep }); toast('Episode saved.'); setEp(null); await reload(); })}>Save</button>
        </div>
        {ep.id && <button className="btn btn--ghost btn--block" onClick={() => confirm('Delete this episode?') && run(async () => { await api('episode-delete', { id: ep.id }); setEp(null); await reload(); })}>Delete episode</button>}
      </>}
    </Sheet>
  );
}

// ---------- Coins ----------
function PickUser({ value, onPick }: { value: Row | null; onPick: (u: Row | null) => void }) {
  const [q, setQ] = useState('');
  const [found, setFound] = useState<Row[]>([]);
  useEffect(() => {
    if (q.trim().length < 2) { setFound([]); return; }
    const t = setTimeout(() => api('users', { q }).then((d) => setFound(d.users.slice(0, 6))).catch(() => setFound([])), 300);
    return () => clearTimeout(t);
  }, [q]);
  if (value) return <div className="pill-row"><span style={{ flex: 1 }}><b>{value.name}</b><br /><span className="tiny">{value.email}</span></span><button className="btn btn--sm btn--ghost" onClick={() => onPick(null)}>Change</button></div>;
  return (
    <>
      <input type="search" placeholder="Search a member by name or email" aria-label="Member" value={q} onChange={(e) => setQ(e.target.value)} />
      {found.length > 0 && <ul className="list">{found.map((u) => <li key={u.id} onClick={() => onPick(u)}><span className="list__main"><span className="list__t">{u.name}</span><span className="list__s">{u.email}</span></span></li>)}</ul>}
    </>
  );
}

function Coins({ toast }: Toast) {
  const { data, error, reload } = useLoad(() => api('coins'));
  const [who, setWho] = useState<Row | null>(null);
  const [amount, setAmount] = useState('');
  const [reason, setReason] = useState('');
  const { busy, err, run } = useAction();
  return (
    <>
      <Head title="Coins" sub="Give or take back coins. The member sees the reason in their wallet." />
      <div className="tile">
        <Field label="Member"><PickUser value={who} onPick={setWho} /></Field>
        <div className="grid2" style={{ marginTop: 14 }}>
          <Field label="Coins" hint="Use a minus to take back, like -50."><input inputMode="numeric" value={amount} onChange={(e) => setAmount(e.target.value.replace(/[^\d-]/g, ''))} /></Field>
          <Field label="Reason"><input value={reason} placeholder="Thank you for the referral" onChange={(e) => setReason(e.target.value)} /></Field>
        </div>
        {err && <p className="err" role="alert">{err}</p>}
        <button className="btn btn--fill" style={{ marginTop: 14 }} disabled={busy || !who || !amount} onClick={() => run(async () => {
          await api('coins-adjust', { user: who!.id, amount: Number(amount), reason });
          toast(`${Number(amount) > 0 ? 'Added' : 'Removed'} ${Math.abs(Number(amount))} coins.`); setAmount(''); setReason(''); await reload();
        })}>{busy ? 'Saving' : 'Save'}</button>
      </div>
      {error && <ErrorNote error={error} retry={reload} />}
      {data && <>
        <section className="sec">
          <div className="sec__h"><span className="k">Coin purchases</span></div>
          <ul className="list">
            {data.orders.map((o: Row) => <li key={o.reference}><span className="list__main"><span className="list__t">{o.name || 'Member'} · {o.coins.toLocaleString('en-NG')} coins</span><span className="list__s">{naira(o.naira)} · {o.status} · {ago(o.created_at)}</span></span></li>)}
            {!data.orders.length && <li><span className="small">No purchases yet.</span></li>}
          </ul>
        </section>
        <section className="sec">
          <div className="sec__h"><span className="k">Latest movements</span></div>
          <ul className="list">
            {data.ledger.map((c: Row) => <li key={c.id}><span className="list__main"><span className="list__t">{c.name || 'Member'}</span><span className="list__s">{c.reason} · {ago(c.created_at)}</span></span><span className="list__end">{c.amount > 0 ? '+' : ''}{c.amount}</span></li>)}
          </ul>
        </section>
      </>}
    </>
  );
}

// ---------- Therapy ----------
function Therapy({ toast }: Toast) {
  const { data, error, reload } = useLoad(() => api('therapy'));
  const [edit, setEdit] = useState<Row | null>(null);
  return (
    <>
      <Head title="Therapy" sub="Therapists, their weekly times and dates, and booked sessions." right={<button className="btn btn--sm btn--fill" onClick={() => setEdit({ name: '', email: '', credentials: '', bio: '', slots: [], dates: [], days_off: [], active: true })}><Icon n="plus" s={16} />Add</button>} />
      {error && <ErrorNote error={error} retry={reload} />}
      {!data && !error && <Skeleton />}
      {data && <>
        <div className="list">
          {data.therapists.map((t: Row) => (
            <button key={t.id} onClick={() => setEdit({ ...t })}>
              <span className="list__main"><span className="list__t">{t.name}{!t.active && <span className="adm__tag">Off</span>}</span><span className="list__s">{t.credentials} · {availability(t)}</span><span className="list__s">{t.active === false ? 'Hidden in the app: turn on Taking bookings' : hasTimes(t) ? 'Shown in the app under Me → Therapy' : 'Shown in the app, but members can’t book until you add times'}</span></span>
              <Icon n="chev" s={16} />
            </button>
          ))}
          {!data.therapists.length && <Empty title="No therapists yet." />}
        </div>
        <section className="sec">
          <div className="sec__h"><span className="k">Coming up</span></div>
          <ul className="list">
            {data.sessions.map((s: Row) => <li key={s.id}><span className="list__main"><span className="list__t">{when(s.starts_at)} · {s.minutes} min</span><span className="list__s">{s.client_name || 'Member'} with {s.therapist_name} · {s.status}</span></span></li>)}
            {!data.sessions.length && <li><span className="small">No sessions booked.</span></li>}
          </ul>
        </section>
        <p className="tiny" style={{ marginTop: 16 }}>Each member’s monthly therapy time is set on their page under Users & cards.</p>
      </>}
      {edit && <TherapistEditor row={edit} close={() => setEdit(null)} saved={async () => { setEdit(null); toast('Therapist saved.'); await reload(); }} />}
    </>
  );
}

function TherapistEditor({ row, close, saved }: { row: Row; close: () => void; saved: () => void }) {
  const [r, setR] = useState<Row>(row);
  const [day, setDay] = useState('1');
  const [start, setStart] = useState('18:00');
  const [date, setDate] = useState(lagosDay(1));
  const [dateStart, setDateStart] = useState('18:00');
  const [offDay, setOffDay] = useState(lagosDay(1));
  const today = lagosDay();
  const dates: Row[] = (r.dates || []).filter((s: Row) => s.date >= today);
  const daysOff: string[] = (r.days_off || []).filter((d: string) => d >= today);
  const addDate = () => {
    if (!date || date < today || dates.some((s) => s.date === date && s.start === dateStart)) return;
    setR({ ...r, dates: [...dates, { date, start: dateStart }].sort((a, b) => (a.date + a.start).localeCompare(b.date + b.start)) });
  };
  const addOff = () => { if (offDay && offDay >= today && !daysOff.includes(offDay)) setR({ ...r, days_off: [...daysOff, offDay].sort() }); };
  const { busy, err, run } = useAction();
  return (
    <Sheet open onClose={close} label="Therapist">
      <h2 className="h3">{r.id ? r.name : 'Add a therapist'}</h2>
      <div style={{ marginTop: 16 }}>
        {!r.id && <Field label="Email" hint="They sign in to the app with this email to see their sessions."><input type="email" value={r.email} onChange={(e) => setR({ ...r, email: e.target.value })} /></Field>}
        <Field label="Name"><input value={r.name} onChange={(e) => setR({ ...r, name: e.target.value })} /></Field>
        <Field label="Credentials"><input placeholder="Clinical psychologist · MDCN registered" value={r.credentials} onChange={(e) => setR({ ...r, credentials: e.target.value })} /></Field>
        <Field label="About"><textarea rows={3} value={r.bio} onChange={(e) => setR({ ...r, bio: e.target.value })} /></Field>
        <Field label="Weekly times (Lagos)">
          <div className="row-gap">
            {(r.slots || []).map((s: Row, i: number) => (
              <button key={i} type="button" className="chip" onClick={() => setR({ ...r, slots: r.slots.filter((_: Row, j: number) => j !== i) })}>{DAYS[s.day]} {s.start} ×</button>
            ))}
          </div>
          <div className="row-gap" style={{ marginTop: 8 }}>
            <select aria-label="Day" value={day} onChange={(e) => setDay(e.target.value)}>{DAYS.slice(1).map((d, i) => <option key={d} value={i + 1}>{d}</option>)}</select>
            <input aria-label="Start time" type="time" value={start} onChange={(e) => setStart(e.target.value)} style={{ width: 120 }} />
            <button type="button" className="btn btn--sm" onClick={() => setR({ ...r, slots: [...(r.slots || []), { day: Number(day), start }] })}>Add time</button>
          </div>
        </Field>
        <Field label="Specific dates (Lagos)" hint="One-off times on a date, on top of the weekly times. Members can book these up to 60 days ahead.">
          <div className="row-gap">
            {dates.map((s) => (
              <button key={s.date + s.start} type="button" className="chip" onClick={() => setR({ ...r, dates: dates.filter((x) => x !== s) })}>{dayLabel(s.date)} {s.start} ×</button>
            ))}
          </div>
          <div className="row-gap" style={{ marginTop: 8 }}>
            <input aria-label="Date" type="date" min={today} value={date} onChange={(e) => setDate(e.target.value)} style={{ width: 160 }} />
            <input aria-label="Start time on that date" type="time" value={dateStart} onChange={(e) => setDateStart(e.target.value)} style={{ width: 120 }} />
            <button type="button" className="btn btn--sm" onClick={addDate}>Add date</button>
          </div>
        </Field>
        <Field label="Days off" hint="No weekly times on these dates. Sessions already booked stay booked.">
          <div className="row-gap">
            {daysOff.map((d) => (
              <button key={d} type="button" className="chip" onClick={() => setR({ ...r, days_off: daysOff.filter((x) => x !== d) })}>{dayLabel(d)} ×</button>
            ))}
          </div>
          <div className="row-gap" style={{ marginTop: 8 }}>
            <input aria-label="Day off" type="date" min={today} value={offDay} onChange={(e) => setOffDay(e.target.value)} style={{ width: 160 }} />
            <button type="button" className="btn btn--sm" onClick={addOff}>Block day</button>
          </div>
        </Field>
        <div className="pill-row"><span style={{ flex: 1 }}>Taking bookings</span><Switch on={r.active !== false} label="Taking bookings" onChange={(v) => setR({ ...r, active: v })} /></div>
      </div>
      {err && <p className="err" role="alert">{err}</p>}
      <button className="btn btn--fill btn--block" style={{ marginTop: 16 }} disabled={busy} onClick={() => run(async () => { await api('therapist-save', { row: r }); saved(); })}>{busy ? 'Saving' : 'Save'}</button>
    </Sheet>
  );
}

// ---------- Community reports ----------
function Community({ toast }: Toast) {
  const { data, error, reload } = useLoad(() => api('reports'));
  const { busy, run } = useAction();
  const act = (it: Row, a: string, m: string) => run(async () => { await api('report-act', { kind: it.kind, id: it.id, act: a }); toast(m); await reload(); });
  return (
    <>
      <Head title="Community" sub="Posts and replies members have reported." />
      {error && <ErrorNote error={error} retry={reload} />}
      {!data && !error && <Skeleton />}
      {data && (data.items.length ? data.items.map((it: Row) => (
        <div key={it.key} className="tile" style={{ marginTop: 10 }}>
          <p className="k">{it.kind === 'reply' ? 'Reply' : 'Post'} · reported {it.count} time{it.count === 1 ? '' : 's'} · {ago(it.last)}</p>
          {it.title && <p style={{ fontWeight: 600, marginTop: 8 }}>{it.title}</p>}
          <p className="small" style={{ marginTop: 6, whiteSpace: 'pre-wrap' }}>{it.body}</p>
          <p className="tiny" style={{ marginTop: 8 }}>By {it.author_name || 'a member'} (only the team sees this)</p>
          <div className="row-gap" style={{ marginTop: 12 }}>
            {it.kind === 'post' && <button className="btn btn--sm" disabled={busy} onClick={() => act(it, 'hide', 'Hidden from Community.')}>Hide post</button>}
            <button className="btn btn--sm" disabled={busy} onClick={() => confirm('Delete this for good?') && act(it, 'remove', 'Deleted.')}>Delete</button>
            <button className="btn btn--sm btn--ghost" disabled={busy} onClick={() => act(it, 'dismiss', 'Report dismissed.')}>It’s fine</button>
          </div>
        </div>
      )) : <Empty title="Nothing reported. All quiet." />)}
    </>
  );
}

// ---------- Affiliates ----------
function Affiliates({ toast }: Toast) {
  const { data, error, reload } = useLoad(() => api('affiliates'));
  const [pay, setPay] = useState<Row | null>(null);
  const [amount, setAmount] = useState('');
  const { busy, err, run } = useAction();
  const due = (data?.affiliates || []).reduce((s: number, a: Row) => s + a.due, 0);
  return (
    <>
      <Head title="Affiliates" sub={data ? `${data.rate}% on each paid order. ${naira(due)} owed in total.` : 'Referral earnings and payouts.'} />
      {error && <ErrorNote error={error} retry={reload} />}
      {!data && !error && <Skeleton />}
      {data && (data.affiliates.length ? (
        <div className="list">
          {data.affiliates.map((a: Row) => (
            <li key={a.id} style={{ flexWrap: 'wrap' }}>
              <span className="list__main" style={{ minWidth: 200 }}>
                <span className="list__t">{a.name} <span className="tiny">?ref={a.code}</span></span>
                <span className="list__s">{a.clicks} clicks · {a.orders} orders · earned {naira(a.earned)} · paid {naira(a.paid)}</span>
                <span className="list__s">{a.bank || 'No bank details yet'}</span>
              </span>
              <span className="list__end"><b style={{ color: 'var(--fg)', fontSize: 15 }}>{naira(a.due)}</b><br />due</span>
              <button className="btn btn--sm" disabled={!a.due} onClick={() => { setPay(a); setAmount(String(a.due)); }}>Record payout</button>
            </li>
          ))}
        </div>
      ) : <Empty title="No affiliates yet." />)}
      {pay && (
        <Sheet open onClose={() => setPay(null)} label="Record payout">
          <h2 className="h3">Pay {pay.name}</h2>
          <p className="small" style={{ marginTop: 6 }}>Send the money from your bank first, then record it here. {pay.bank}</p>
          <Field label="Amount paid (₦)"><input inputMode="numeric" value={amount} onChange={(e) => setAmount(e.target.value.replace(/\D/g, ''))} /></Field>
          {err && <p className="err" role="alert">{err}</p>}
          <button className="btn btn--fill btn--block" style={{ marginTop: 16 }} disabled={busy || !amount} onClick={() => run(async () => { await api('payout', { user: pay.id, amount: Number(amount) }); toast('Payout recorded.'); setPay(null); await reload(); })}>{busy ? 'Saving' : 'Record payout'}</button>
        </Sheet>
      )}
    </>
  );
}

// ---------- Team (owner only) ----------
function Team({ toast }: Toast) {
  const { data, error, reload } = useLoad(() => Promise.all([api('team'), api('log')]).then(([t, l]): Row => ({ ...t, log: l.log })));
  const [f, setF] = useState({ email: '', name: '', role: 'support' });
  const { busy, err, run } = useAction();
  const nav = useNavigate();
  return (
    <>
      <Head title="Team" sub="Add people and choose what they can open. Only you can see this page." />
      <div className="tile">
        <div className="grid2">
          <Field label="Email"><input type="email" value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} /></Field>
          <Field label="Name"><input value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} /></Field>
        </div>
        <Field label="Role">
          <select value={f.role} onChange={(e) => setF({ ...f, role: e.target.value })}>
            {Object.keys(ROLE_HELP).map((r) => <option key={r} value={r}>{ROLE_LABEL[r]}: {ROLE_HELP[r]}</option>)}
          </select>
        </Field>
        {err && <p className="err" role="alert">{err}</p>}
        <button className="btn btn--fill" style={{ marginTop: 14 }} disabled={busy || !f.email} onClick={() => run(async () => { await api('team-add', f); toast(`Added. We emailed ${f.email} how to sign in.`); setF({ email: '', name: '', role: 'support' }); await reload(); })}>{busy ? 'Adding' : 'Add to team'}</button>
        <p className="tiny" style={{ marginTop: 10 }}>They sign in at {location.host}/admin with that email. Adding the same email again changes their role.</p>
      </div>
      {error && <ErrorNote error={error} retry={reload} />}
      {data && <>
        <section className="sec">
          <div className="sec__h"><span className="k">People</span></div>
          <ul className="list">
            <li><span className="list__main"><span className="list__t">{data.owner || 'OWNER_EMAIL not set'}</span><span className="list__s">Everything, including Team</span></span><span className="adm__role">Owner</span></li>
            {data.team.map((t: Row) => (
              <li key={t.email}>
                <span className="list__main"><span className="list__t">{t.name || t.email}</span><span className="list__s">{t.name ? `${t.email} · ` : ''}{ROLE_HELP[t.role]}</span></span>
                <span className="adm__role">{ROLE_LABEL[t.role]}</span>
                <button className="btn btn--sm btn--ghost" aria-label={`Remove ${t.email}`} disabled={busy} onClick={() => confirm(`Remove ${t.email} from the team?`) && run(async () => { await api('team-remove', { email: t.email }); toast('Removed.'); await reload(); })}><Icon n="close" s={16} /></button>
              </li>
            ))}
          </ul>
        </section>
        <section className="sec">
          <div className="sec__h"><span className="k">Activity</span></div>
          <ul className="list">
            {data.log.map((l: Row) => (
              <li key={l.id} onClick={() => l.action.startsWith('user.') && nav(`/admin/users/${l.target}`)}>
                <span className="list__main"><span className="list__t">{l.action.replace('.', ' · ')}</span><span className="list__s">{l.actor} · {l.target}{Object.keys(l.detail || {}).length ? ` · ${JSON.stringify(l.detail)}` : ''}</span></span>
                <span className="list__end">{ago(l.created_at)}</span>
              </li>
            ))}
            {!data.log.length && <li><span className="small">Nothing yet.</span></li>}
          </ul>
        </section>
      </>}
    </>
  );
}
