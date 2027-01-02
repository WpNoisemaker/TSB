// A1–A6: no card, no app. Scan a card, enter the code from the packaging, set up the page, done.
import { useEffect, useRef, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { auth, db, server, sb, DEMO } from '../lib/data';
import { askNotifications, cardToken, canNotify, isIOS, isStandalone } from '../lib/platform';
import type { PageContent, Tier } from '../lib/types';
import { firstName } from '../lib/format';
import { CardFace } from '../ui/CardTwin';
import { Bar, Check, Field, Icon, useAction, useApp } from '../ui/kit';
import { Scanner } from '../ui/Scanner';

type Found = { tier: Tier; size: number; finish: string; layout: string; printed: { name?: string; title?: string; org?: string; city?: string }; card_no: number; claimed: boolean };
const SAMPLE = { name: 'Your name', title: 'Your title', org: 'TSB Card', city: 'Abuja' };

export function Welcome() {
  return (
    <div className="screen" style={{ paddingTop: 'max(24px, env(safe-area-inset-top))' }}>
      <span className="logo">TSB<i /></span>
      <div style={{ maxWidth: 340, margin: '48px auto 40px', transform: 'rotate(-8deg)' }}>
        <CardFace tier="pro" p={SAMPLE} />
      </div>
      <h1 className="h1" style={{ fontSize: 40 }}>Your card is the <span className="bracket">key.</span></h1>
      <p className="lede" style={{ marginTop: 12 }}>TSB opens with a TSB Card. Scan yours to unlock your page, your network and everything that comes with it.</p>
      <div className="btns" style={{ marginTop: 28 }}>
        <Link className="btn btn--fill btn--block" to="/scan"><Icon n="scan" />Scan my card</Link>
        <Link className="btn btn--block btn--ghost" to="/signin">I’ve set up before · sign in</Link>
      </div>
      <p className="small" style={{ textAlign: 'center', marginTop: 16 }}>No card yet? <a className="u" href="https://shinabello.com/card/" target="_blank" rel="noopener noreferrer">Order one at shinabello.com</a></p>
    </div>
  );
}

export function ScanCard() {
  const nav = useNavigate();
  const [err, setErr] = useState('');
  const busy = useRef(false);
  const onCode = async (text: string) => {
    if (busy.current) return;
    const token = cardToken(text);
    if (!token) { setErr('That QR code isn’t a TSB Card. Scan the back of one of your cards.'); return; }
    busy.current = true;
    try {
      const found = await server<Found>('activate', { step: 'scan', token });
      nav('/code', { state: { token, found } });
    } catch (e) { setErr((e as Error).message); busy.current = false; }
  };
  return (
    <div className="screen">
      <Bar title="Scan your card" back="/" />
      <Scanner onCode={onCode} />
      <h2 className="h2" style={{ marginTop: 24 }}>Hold the back of your card inside the frame.</h2>
      <p className="small" style={{ marginTop: 8 }}>QR side up, in good light. It takes about a second.</p>
      {err && <p className="err" role="alert">{err}</p>}
      <p style={{ marginTop: 16 }}><Link className="u small" to="/code">Type the code from your folder instead</Link></p>
      {DEMO && <button className="btn btn--sm" style={{ marginTop: 16 }} onClick={() => onCode(`${location.origin}/c/demo2-card4-token`)}>Demo: pretend I scanned a card</button>}
    </div>
  );
}

export function EnterCode() {
  const nav = useNavigate();
  const { state } = useLocation() as { state?: { token?: string; found?: Found } };
  const found = state?.found;
  const [chars, setChars] = useState<string[]>(Array(8).fill(''));
  const refs = useRef<(HTMLInputElement | null)[]>([]);
  const { busy, err, run } = useAction();
  useEffect(() => { refs.current[0]?.focus(); }, []);

  const set = (i: number, v: string) => {
    const clean = v.toUpperCase().replace(/[^A-Z0-9]/g, '');
    if (clean.length > 1) { // pasted
      const next = [...chars]; clean.slice(0, 8 - i).split('').forEach((c, k) => (next[i + k] = c)); setChars(next);
      refs.current[Math.min(7, i + clean.length)]?.focus(); return;
    }
    const next = [...chars]; next[i] = clean; setChars(next);
    if (clean && i < 7) refs.current[i + 1]?.focus();
  };
  const code = chars.join('');
  const unlock = () => run(async () => {
    const r = await server<{ token_hash: string; first: boolean }>('activate', { step: 'claim', token: state?.token, code });
    try { sessionStorage.setItem('tsb-card', state?.token || ''); } catch { /* private mode */ }
    await auth.withTokenHash(r.token_hash);
    nav(r.first ? '/setup' : '/', { replace: true });
  });

  return (
    <div className="screen">
      <Bar back="/scan" />
      {found ? (
        <>
          <p className="k k--gold">Card found</p>
          <div style={{ maxWidth: 360, margin: '16px 0 20px' }}><CardFace tier={found.tier} finish={found.finish} layout="horizontal" p={found.printed} back /></div>
          <h1 className="h2">TSB {found.tier === 'premium' ? 'Premium' : 'Pro'} · pack of {found.size}</h1>
          <p className="small" style={{ marginTop: 4 }}>{found.printed.name ? `Printed for ${found.printed.name}` : 'Your pack'}{found.claimed ? ' · already set up, this signs you in' : ''}</p>
        </>
      ) : (
        <h1 className="h2">Type the code from your folder</h1>
      )}
      <p className="lede" style={{ margin: '16px 0 18px' }}>Enter the 8-character code printed inside your packaging. Any card from the pack works.</p>
      <form onSubmit={(e) => { e.preventDefault(); if (code.length === 8) unlock(); }}>
        <div className="code" role="group" aria-label="8-character code">
          {chars.map((c, i) => (
            <input key={i} ref={(el) => { refs.current[i] = el; }} value={c} maxLength={8} inputMode="text" autoCapitalize="characters" autoComplete="one-time-code" aria-label={`Character ${i + 1}`}
              onChange={(e) => set(i, e.target.value)} onKeyDown={(e) => { if (e.key === 'Backspace' && !c && i > 0) refs.current[i - 1]?.focus(); }} />
          ))}
        </div>
        <button className="btn btn--fill btn--block" style={{ marginTop: 20 }} disabled={code.length !== 8 || busy}>{busy ? 'Checking…' : 'Unlock TSB App'}</button>
        {err && <p className="err" role="alert">{err}</p>}
      </form>
      <p className="tiny" style={{ marginTop: 14 }}>The code makes sure only the person who bought these cards can switch them on.</p>
      {DEMO && <p className="tiny" style={{ marginTop: 8 }}>Demo: any 8 characters work.</p>}
    </div>
  );
}

// The code's length (6 to 10 digits) is a Supabase setting, so the field takes any of them.
export function SignIn() {
  const nav = useNavigate();
  const linkError = (useLocation().state as { linkError?: string } | null)?.linkError;
  const [email, setEmail] = useState('');
  const [sent, setSent] = useState(false);
  const [code, setCode] = useState('');
  const { busy, err, run } = useAction();
  return (
    <div className="screen">
      <Bar title="Sign in" back="/" />
      <h1 className="h2" style={{ marginTop: 8 }}>{sent ? 'Check your email.' : 'Welcome back.'}</h1>
      <p className="lede" style={{ margin: '10px 0 20px' }}>{sent ? `We sent a sign-in link and a code to ${email}. Tap the link, or type the code here.` : 'Use the email from your order. Or scan one of your cards and enter the code from the packaging.'}</p>
      {!sent ? (
        <form onSubmit={(e) => { e.preventDefault(); run(async () => { await auth.sendCode(email.trim()); setSent(true); }); }}>
          <Field label="Email"><input className="input" type="email" autoComplete="email" required value={email} onChange={(e) => setEmail(e.target.value)} /></Field>
          <button className="btn btn--fill btn--block" style={{ marginTop: 18 }} disabled={busy}>{busy ? 'Sending…' : 'Send me a code'}</button>
        </form>
      ) : (
        <form onSubmit={(e) => { e.preventDefault(); run(async () => { await auth.verifyCode(email.trim(), code.trim()); nav('/', { replace: true }); }); }}>
          <Field label="Code from the email"><input className="input" inputMode="numeric" autoComplete="one-time-code" value={code} onChange={(e) => setCode(e.target.value.replace(/\D/g, '').slice(0, 10))} /></Field>
          <button className="btn btn--fill btn--block" style={{ marginTop: 18 }} disabled={busy || code.length < 6}>{busy ? 'Signing in…' : 'Sign in'}</button>
          <button type="button" className="btn btn--ghost btn--block" onClick={() => setSent(false)}>Use a different email</button>
        </form>
      )}
      {(err || (!sent && linkError)) && <p className="err" role="alert">{err || linkError}</p>}
      <Link className="btn btn--block" style={{ marginTop: 24 }} to="/scan"><Icon n="scan" />Scan a card instead</Link>
    </div>
  );
}

/** A4–A6: what your card opens → your card is live → notifications. */
export function Setup() {
  const { me, refreshMe, toast } = useApp();
  const nav = useNavigate();
  const { pathname } = useLocation();
  const [f, setF] = useState({ name: me.name, title: me.title, org: me.org });
  const [photo, setPhoto] = useState('');
  const { busy, err, run } = useAction();
  const token = (() => { try { return sessionStorage.getItem('tsb-card') || ''; } catch { return ''; } })();

  if (pathname.endsWith('/live')) return <Live />;
  if (pathname.endsWith('/notify')) return <NotifyAsk />;

  const save = () => run(async () => {
    await db.update('profiles', { id: me.id }, f);
    if (photo) {
      const page = await db.one<{ content: PageContent }>('pages', { owner: me.id });
      await db.upsert('pages', { owner: me.id, content: { ...(page?.content || {}), photo } });
    }
    await refreshMe();
    nav('/setup/live');
  });
  const upload = async (file?: File) => {
    if (!file) return;
    if (DEMO || !sb) { setPhoto(URL.createObjectURL(file)); return; }
    const path = `${me.id}/photo-${Date.now()}.${file.name.split('.').pop() || 'jpg'}`;
    const { error } = await sb.storage.from('photos').upload(path, file, { upsert: true });
    if (error) return toast('The photo didn’t upload. Try a smaller one.');
    setPhoto(sb.storage.from('photos').getPublicUrl(path).data.publicUrl);
  };

  return (
    <div className="screen">
      <Bar title="Step 1 of 2" back={false} />
      <h1 className="h1">What your card opens</h1>
      <p className="lede" style={{ margin: '10px 0 22px' }}>This is the page people land on when they scan one of your cards. You can change the page any time; the printed cards stay as ordered.</p>
      <label style={{ display: 'flex', alignItems: 'center', gap: 16, marginBottom: 22, cursor: 'pointer' }}>
        <span style={{ width: 84, height: 84, background: photo ? `center/cover url(${photo})` : 'var(--canvas)', display: 'grid', placeItems: 'center', filter: 'grayscale(1)', flex: 'none' }}>{!photo && <Icon n="plus" />}</span>
        <span><b>Add a photo</b><span className="small" style={{ display: 'block' }}>Optional. Black-and-white works beautifully.</span></span>
        <input type="file" accept="image/*" className="sr" onChange={(e) => upload(e.target.files?.[0])} />
      </label>
      <Field label="Full name"><input className="input" value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} /></Field>
      <Field label="Title"><input className="input" value={f.title} onChange={(e) => setF({ ...f, title: e.target.value })} /></Field>
      <Field label="Organisation"><input className="input" value={f.org} onChange={(e) => setF({ ...f, org: e.target.value })} /></Field>
      <Field label="Page address" hint="A private code, not a link to type or share. People reach your page by scanning one of your cards.">
        <span className="input input--ro"><Icon n="lock" s={16} />{`${location.host}/c/${token ? token.slice(0, 5) : '•••••'}-•••••-•••••`}</span>
      </Field>
      <button className="btn btn--fill btn--block" style={{ marginTop: 24 }} onClick={save} disabled={busy}>{busy ? 'Saving…' : 'Continue'}</button>
      {err && <p className="err">{err}</p>}
    </div>
  );
}

function Live() {
  const { me } = useApp();
  const nav = useNavigate();
  return (
    <div className="screen" style={{ paddingTop: 'max(32px, env(safe-area-inset-top))' }}>
      <div style={{ maxWidth: 360, margin: '8px auto 32px', transform: 'rotate(-4deg)' }}><CardFace tier={me.tier} finish={me.tier === 'premium' ? 'colour' : 'black'} p={me} /></div>
      <h1 className="h1" style={{ fontSize: 40 }}>Your card is <span className="bracket">live.</span></h1>
      <p className="lede" style={{ marginTop: 12 }}>Anyone who scans one of your cards now lands on your page. Every visit, email and booking shows up here.</p>
      <ul className="list" style={{ marginTop: 20 }}>
        {['Your page is published', `${me.tier === 'premium' ? '1,000' : '100'} welcome coins in your wallet`, 'Network ready for your first contact'].map((t) => (
          <li key={t}><Check on onChange={() => {}} label={t} /><span className="list__main">{t}</span></li>
        ))}
      </ul>
      <button className="btn btn--fill btn--block" style={{ marginTop: 24 }} onClick={() => nav('/setup/notify')}>Continue</button>
    </div>
  );
}

function NotifyAsk() {
  const nav = useNavigate();
  const { me } = useApp();
  const done = () => nav('/', { replace: true });
  const needsInstall = isIOS() && !isStandalone();
  return (
    <div className="screen" style={{ paddingTop: 'max(32px, env(safe-area-inset-top))' }}>
      <div className="stack" style={{ ['--s' as string]: '10px' }}>
        <div className="tile"><p className="tiny">TSB App · Inbox · now</p><p><b>Amara Mensah emailed you</b></p><p className="small">From your page: “Help planning our Abuja launch”</p></div>
        <div className="tile" style={{ opacity: .7 }}><p className="tiny">TSB App · Meetings · 2m</p><p><b>Kunle Ogunleye booked a meeting</b></p><p className="small">Thu · 10:00 · Google Meet</p></div>
      </div>
      <h1 className="h1" style={{ marginTop: 28 }}>Know when your card is working, {firstName(me.name)}.</h1>
      <p className="lede" style={{ marginTop: 12 }}>We’ll tell you when someone emails you from your page, books a meeting or sends their details back. Visits arrive as a summary, not one by one.</p>
      {needsInstall && <p className="tile small" style={{ marginTop: 16 }}>On iPhone, notifications work once TSB App is on your Home Screen: tap Share, then “Add to Home Screen”.</p>}
      <div className="btns" style={{ marginTop: 24 }}>
        {canNotify() && <button className="btn btn--fill btn--block" onClick={async () => { await askNotifications(); done(); }}>Turn on notifications</button>}
        <button className="btn btn--ghost btn--block" onClick={done}>Not now</button>
      </div>
      <p className="tiny" style={{ marginTop: 12, textAlign: 'center' }}>Private reminders never say what they’re about. Change all of this in Me → Notifications.</p>
    </div>
  );
}
