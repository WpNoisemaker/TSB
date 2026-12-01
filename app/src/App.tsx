import { lazy, Suspense, useCallback, useEffect, useState } from 'react';
import { Navigate, NavLink, Route, Routes, useLocation } from 'react-router-dom';
import { auth, db, DEMO } from './lib/data';
import { DEMO_ID } from './lib/demo';
import type { Profile, Task } from './lib/types';
import { lagosToday, time } from './lib/format';
import { AppCtx, Icon, Skeleton, useToast } from './ui/kit';
import { Welcome, ScanCard, EnterCode, SignIn, Setup } from './screens/Unlock';
import Today from './screens/Today';

const Network = lazy(() => import('./screens/Network'));
const Card = lazy(() => import('./screens/Card'));
const Discover = lazy(() => import('./screens/Discover'));
const Me = lazy(() => import('./screens/Me'));
const Plan = lazy(() => import('./screens/Plan'));
const Private = lazy(() => import('./screens/Private'));
const Admin = lazy(() => import('./screens/Admin'));

// Main screens keep the tab bar. Every Network tab (People, Inbox, Meetings, Events) counts, with or without a trailing slash.
const TOP = /^\/(network|inbox|meetings|events|card|discover|community|me)?\/?$/;
const isDark = (p: string) => (p.startsWith('/card') && !/^\/card\/(page|orders)/.test(p)) || p.startsWith('/me') || p.startsWith('/private') || p.startsWith('/money') || ['/approve', '/exchange', '/setup/live', '/setup/notify'].includes(p);

export default function App() {
  const [session, setSession] = useState<'loading' | 'out' | 'in'>('loading');
  const [me, setMe] = useState<Profile | null>(null);
  const [unread, setUnread] = useState(0);
  const { msg, show } = useToast();
  const loc = useLocation();

  const refreshMe = useCallback(async () => {
    const s = await auth.session();
    if (!s) { setMe(null); setSession('out'); return; }
    const id = s === 'demo' ? DEMO_ID : s.user.id;
    const p = await db.one<Profile>('profiles', { id }).catch(() => null);
    setMe(p);
    setSession(p ? 'in' : 'out');
    if (p) db.list<{ read_at: string | null }>('notifications', { order: ['created_at', false], limit: 50 }).then((n) => setUnread(n.filter((x) => !x.read_at).length)).catch(() => {});
  }, []);

  useEffect(() => { refreshMe(); return auth.onChange(refreshMe); }, [refreshMe]);
  useEffect(() => {
    if (session !== 'in') return;
    const ric = (window as { requestIdleCallback?: (f: () => void) => number }).requestIdleCallback;
    const t = ric ? ric(preload) : window.setTimeout(preload, 1500);
    return () => { if (!ric) clearTimeout(t); };
  }, [session]);

  const dark = isDark(loc.pathname);
  useEffect(() => {
    document.querySelector('meta[name=theme-color]')?.setAttribute('content', dark || session !== 'in' ? '#0D0E11' : '#F6F6F3');
    document.body.style.background = dark || session !== 'in' ? '#0D0E11' : '#F6F6F3';
  }, [dark, session]);

  // TSB Admin has its own sign-in: team members may have no cards or profile.
  if (loc.pathname.startsWith('/admin')) return <Suspense fallback={<Skeleton />}><Routes><Route path="/admin/*" element={<Admin />} /></Routes></Suspense>;

  if (session === 'loading') return <div className="app dark"><main className="main"><Skeleton /></main></div>;

  if (session === 'out' || !me) {
    return (
      <div className="app dark">
        <main className="main main--bare">
          <Routes>
            <Route path="/scan" element={<ScanCard />} />
            <Route path="/code" element={<EnterCode />} />
            <Route path="/signin" element={<SignIn />} />
            <Route path="*" element={<Welcome />} />
          </Routes>
        </main>
        {msg && <div className="toast" role="status">{msg}</div>}
      </div>
    );
  }

  const top = TOP.test(loc.pathname);
  return (
    <AppCtx.Provider value={{ me, tier: me.tier, refreshMe, toast: show, unread, setUnread }}>
      <div className={`app app--tabs${dark ? ' dark' : ''}`}>
        <Rail />
        <main className="main" key={section(loc.pathname)}>
          <Suspense fallback={<Skeleton />}>
            <Routes>
              <Route path="/" element={<Today />} />
              <Route path="/setup/*" element={<Setup />} />
              <Route path="/network/*" element={<Network />} />
              <Route path="/inbox/*" element={<Network />} />
              <Route path="/meetings/*" element={<Network />} />
              <Route path="/exchange" element={<Network />} />
              <Route path="/events/*" element={<Network />} />
              <Route path="/planner" element={<Plan />} />
              <Route path="/focus" element={<Plan />} />
              <Route path="/private/*" element={<Private />} />
              <Route path="/money" element={<Private />} />
              <Route path="/card/*" element={<Card />} />
              <Route path="/discover/*" element={<Discover />} />
              <Route path="/community/*" element={<Discover />} />
              <Route path="/me/*" element={<Me />} />
              <Route path="/notifications" element={<Me />} />
              <Route path="/approve" element={<Me />} />
              <Route path="/scan" element={<Navigate to="/" replace />} />
              <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
          </Suspense>
        </main>
        {top && <Tabs />}
        {DEMO && <DemoBadge />}
        <Reminders />
        <Offline />
        {msg && <div className="toast" role="status">{msg}</div>}
      </div>
    </AppCtx.Provider>
  );
}

/** Which tab a path belongs to. Moving inside one tab (Network → Inbox → Events) keeps the screen mounted instead of rebuilding it. */
const section = (path: string) => NAV.find(([to]) => active(path, to))?.[0] ?? path.split('/')[1];

/** Fetch the other screens' code while the phone is idle, so the first tap on a tab doesn't wait on the network. */
const preload = () => [import('./screens/Network'), import('./screens/Card'), import('./screens/Discover'), import('./screens/Me'), import('./screens/Plan'), import('./screens/Private')];

const NAV: [string, string, string][] = [['/', 'Today', 'home'], ['/network', 'Network', 'people'], ['/card', 'Card', 'card'], ['/discover', 'Discover', 'compass'], ['/me', 'Me', 'user']];
const active = (path: string, to: string) => to === '/'
  ? path === '/' || /^\/(planner|focus)/.test(path)
  : path.startsWith(to) || (to === '/network' && /^\/(inbox|meetings|exchange|events)/.test(path)) || (to === '/discover' && path.startsWith('/community')) || (to === '/me' && /^\/(notifications|private|money)/.test(path));

function Tabs() {
  const { pathname } = useLocation();
  return (
    <nav className="tabs" aria-label="Main">
      {NAV.map(([to, label, icon]) => (
        <NavLink key={to} to={to} className={`tab${to === '/card' ? ' tab--card' : ''}`} aria-current={active(pathname, to) ? 'page' : undefined}>
          {to === '/card' ? <span className="tab__card"><Icon n="card" s={22} /></span> : <Icon n={icon} s={22} />}
          <span>{label}</span>
        </NavLink>
      ))}
    </nav>
  );
}

function Rail() {
  const { pathname } = useLocation();
  return (
    <nav className="rail" aria-label="Main">
      <span className="logo">TSB<i /></span>
      {NAV.map(([to, label, icon]) => (
        <NavLink key={to} to={to} aria-current={active(pathname, to) ? 'page' : undefined}><Icon n={icon} />{label}</NavLink>
      ))}
      <p className="rail__foot">TSB Card · a product of Tech Utility Tools</p>
    </nav>
  );
}

function DemoBadge() {
  return <p className="tiny" title="Demo data. Add the Supabase keys to go live." style={{ position: 'fixed', left: '50%', transform: 'translateX(-50%)', top: 0, borderRadius: '0 0 4px 4px', zIndex: 40, background: 'var(--gold)', color: 'var(--ink)', padding: '1px 6px', fontSize: 9, fontWeight: 700, letterSpacing: '.1em' }}>DEMO</p>;
}

/** B4/K: reminders drop in from the top while the app is open, and wait for a tap. Snooze is 10 or 15 minutes only. */
function Reminders() {
  const [due, setDue] = useState<Task | null>(null);
  const [seen] = useState(() => new Set<string>());
  useEffect(() => {
    const check = async () => {
      const today = lagosToday();
      const now = new Date();
      const hm = new Intl.DateTimeFormat('en-GB', { timeZone: 'Africa/Lagos', hour: '2-digit', minute: '2-digit' }).format(now);
      const tasks = await db.list<Task>('tasks', { eq: { due: today, done: false } }).catch(() => []);
      const next = tasks.find((t) => !seen.has(t.id + (t.remind_at || '')) && (t.remind_at ? new Date(t.remind_at) <= now : !!t.at && t.at.slice(0, 5) <= hm && t.at.slice(0, 5) >= time(new Date(now.getTime() - 30 * 60000).toISOString())));
      if (next) setDue((d) => d || next);
    };
    check();
    const i = setInterval(check, 30000);
    return () => clearInterval(i);
  }, [seen]);
  if (!due) return null;
  const close = () => { seen.add(due.id + (due.remind_at || '')); setDue(null); };
  const snooze = async (m: number) => {
    const at = new Date(Date.now() + m * 60000).toISOString();
    close();
    await db.update('tasks', { id: due.id }, { remind_at: at });
  };
  return (
    <div className="banner" role="alert">
      <p className="k k--gold">Reminder</p>
      <p style={{ fontWeight: 600, marginTop: 4 }}>{due.private ? 'You have a reminder.' : due.title}</p>
      <div className="btns" style={{ gridTemplateColumns: '1fr 1fr 1fr' }}>
        <button className="btn btn--fill" onClick={async () => { close(); await db.update('tasks', { id: due.id }, { done: true }); }}>Done</button>
        <button className="btn" onClick={() => snooze(10)}>10 min</button>
        <button className="btn" onClick={() => snooze(15)}>15 min</button>
      </div>
    </div>
  );
}

/** S3: an honest offline notice. */
function Offline() {
  const [off, setOff] = useState(!navigator.onLine);
  useEffect(() => {
    const on = () => setOff(false), offf = () => setOff(true);
    addEventListener('online', on); addEventListener('offline', offf);
    return () => { removeEventListener('online', on); removeEventListener('offline', offf); };
  }, []);
  if (!off) return null;
  return <div className="offline" role="status"><span>You’re offline. What’s on screen stays here; saving needs a connection.</span><button className="btn btn--sm" onClick={() => location.reload()}>Retry</button></div>;
}
