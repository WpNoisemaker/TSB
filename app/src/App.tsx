import { lazy, Suspense, useCallback, useEffect, useState } from 'react';
import { Navigate, NavLink, Route, Routes, useLocation } from 'react-router-dom';
import { auth, db, DEMO } from './lib/data';
import { DEMO_ID } from './lib/demo';
import type { Profile } from './lib/types';
import { AppCtx, Icon, Skeleton, useToast } from './ui/kit';
import { Welcome, ScanCard, EnterCode, SignIn, Setup } from './screens/Unlock';
import Today from './screens/Today';

const Network = lazy(() => import('./screens/Network'));
const Card = lazy(() => import('./screens/Card'));
const Discover = lazy(() => import('./screens/Discover'));
const Me = lazy(() => import('./screens/Me'));

const TOP = ['/', '/network', '/inbox', '/meetings', '/card', '/discover', '/community', '/me'];
const isDark = (p: string) => (p.startsWith('/card') && !/^\/card\/(page|orders)/.test(p)) || p.startsWith('/me') || ['/approve', '/exchange', '/setup/live', '/setup/notify'].includes(p);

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

  const dark = isDark(loc.pathname);
  useEffect(() => {
    document.querySelector('meta[name=theme-color]')?.setAttribute('content', dark || session !== 'in' ? '#0D0E11' : '#F6F6F3');
    document.body.style.background = dark || session !== 'in' ? '#0D0E11' : '#F6F6F3';
  }, [dark, session]);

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

  const top = TOP.includes(loc.pathname);
  return (
    <AppCtx.Provider value={{ me, tier: me.tier, refreshMe, toast: show, unread, setUnread }}>
      <div className={`app app--tabs${dark ? ' dark' : ''}`}>
        <Rail />
        <main className="main" key={loc.pathname.split('/')[1]}>
          <Suspense fallback={<Skeleton />}>
            <Routes>
              <Route path="/" element={<Today />} />
              <Route path="/setup/*" element={<Setup />} />
              <Route path="/network/*" element={<Network />} />
              <Route path="/inbox/*" element={<Network />} />
              <Route path="/meetings/*" element={<Network />} />
              <Route path="/exchange" element={<Network />} />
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
        {msg && <div className="toast" role="status">{msg}</div>}
      </div>
    </AppCtx.Provider>
  );
}

const NAV: [string, string, string][] = [['/', 'Today', 'home'], ['/network', 'Network', 'people'], ['/card', 'Card', 'card'], ['/discover', 'Discover', 'compass'], ['/me', 'Me', 'user']];
const active = (path: string, to: string) => (to === '/' ? path === '/' : path.startsWith(to) || (to === '/network' && /^\/(inbox|meetings|exchange)/.test(path)) || (to === '/discover' && path.startsWith('/community')) || (to === '/me' && path === '/notifications'));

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
