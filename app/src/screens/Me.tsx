// J1–J3, D3–D4, K4: you, coins and status, email, booking page, notifications, website sign-in, sign out.
import { useCoinRules } from '../lib/economy';
import { lazy, Suspense, useState } from 'react';
import { Link, matchPath, useLocation, useNavigate } from 'react-router-dom';
import { auth, db, server, DEMO, WP_URL } from '../lib/data';
import type { Bundle, Coin, Note, Profile } from '../lib/types';
import { ago, dayMonth, initials, lagosToday, naira } from '../lib/format';
import { Bar, CoinStack, CountUp, GoldCoin, Empty, ErrorNote, Field, Icon, Seg, Skeleton, Switch, useAction, useApp, useLoad } from '../ui/kit';
import { Scanner } from '../ui/Scanner';

const Phone = lazy(() => import('./Phone'));

export default function Me() {
  const { pathname } = useLocation();
  const m = (p: string) => matchPath(p, pathname);
  if (pathname.startsWith('/me/phone')) return <Suspense fallback={<Skeleton />}><Phone /></Suspense>;
  if (m('/me/profile')) return <ProfileEdit />;
  if (m('/me/email')) return <Email />;
  if (m('/me/meetings')) return <BookingPage />;
  if (m('/me/alerts')) return <AlertSettings />;
  if (m('/me/coins')) return <Coins />;
  if (m('/me/buy')) return <BuyCoins />;
  if (m('/me/accounts')) return <Accounts />;
  if (m('/me/scan')) return <ScanWebsite />;
  if (m('/notifications')) return <Notifications />;
  if (m('/approve')) return <Approve />;
  return <Hub />;
}

const LADDER: [string, number][] = [['Newcomer', 0], ['Rising', 300], ['Trailblazer', 1000], ['Icon', 3000]];

function Hub() {
  const { me, refreshMe, toast } = useApp();
  const { data: coins, reload } = useLoad(() => db.list<Coin>('coins', { order: ['created_at', false], limit: 2000 }));
  const { busy, run } = useAction();
  const balance = (coins || []).reduce((s, c) => s + c.amount, 0);
  const earned = (coins || []).filter((c) => c.amount > 0).reduce((s, c) => s + c.amount, 0);
  const level = [...LADDER].reverse().find(([, n]) => earned >= n)!;
  const nextLevel = LADDER[LADDER.indexOf(level) + 1];
  const claimed = me.last_claim === lagosToday();
  const rules = useCoinRules(me.tier);
  const claim = () => run(async () => {
    const amt = await db.rpc<number>('claim_daily');
    await Promise.all([reload(), refreshMe()]);
    toast(amt ? `+${amt} coins. ${me.streak + 1}-day streak.` : 'Already claimed today.');
  });
  return (
    <div className="screen">
      <div className="top"><h1 className="h1" style={{ fontSize: 30 }}>Me</h1><Link to="/notifications" className="iconbtn" aria-label="Notifications"><Icon n="bell" s={18} /></Link></div>
      <Link to="/me/profile" style={{ display: 'flex', gap: 14, alignItems: 'center' }}>
        <span className="av" style={{ width: 56, height: 56, fontSize: 18 }}>{initials(me.name)}</span>
        <span className="list__main"><span className="list__t" style={{ fontSize: 18 }}>{me.name}</span><span className="list__s">{[me.title, me.org].filter(Boolean).join(' · ')}</span></span>
        <span className={`tag${me.tier === 'premium' ? ' tag--gold' : ''}`}>{me.tier === 'premium' ? 'Premium' : 'Pro'}</span>
      </Link>

      <div className="tile" style={{ marginTop: 20 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
          <div><p className="k">Coins</p><p className="big" style={{ marginTop: 6, display: 'flex', alignItems: 'center', gap: 10 }}><GoldCoin s={34} className="coin--lg" /><CountUp to={balance} /></p></div>
          <span style={{ display: 'flex', gap: 14 }}><Link to="/me/buy" className="small u">Buy</Link><Link to="/me/coins" className="small u">History</Link></span>
        </div>
        <button className="btn btn--fill btn--block" style={{ marginTop: 16 }} disabled={claimed || busy} onClick={claim}>
          {claimed ? `Claimed today · ${me.streak}-day streak` : `Claim today’s ${rules.daily} ${rules.daily === 1 ? 'coin' : 'coins'}`}
        </button>
        <div style={{ marginTop: 18 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 13 }}><b>{level[0]}</b><span style={{ color: 'var(--sub)' }}>{nextLevel ? `${nextLevel[1] - earned} to ${nextLevel[0]}` : 'Top of the ladder'}</span></div>
          <div className="meter meter--gold"><i style={{ width: `${nextLevel ? ((earned - level[1]) / (nextLevel[1] - level[1])) * 100 : 100}%` }} /></div>
          <p className="tiny" style={{ marginTop: 8 }}>{LADDER.map(([l]) => l).join(' → ')}</p>
        </div>
      </div>

      <nav className="list" style={{ marginTop: 16 }}>
        {([
          ['/private', 'lock', 'Private space', 'Mood, journal and therapy. Kept apart from everything else'],
          ['/money', 'wallet', 'Money', 'Spending envelopes, savings goal, bill reminders'],
          ['/me/phone', 'phone', 'Business line', me.tier === 'premium' ? 'Your number, calls, voicemail and Smart Analytics' : 'Premium: your own business number'],
          ['/me/email', 'mail', 'Email', me.tier === 'premium' ? (me.mailbox ? me.mailbox.address : 'Connect your own mailbox') : `${me.email_handle}@tsbcard.ng`],
          ['/me/meetings', 'cal', 'Booking page', 'Hours, lengths, Meet and Zoom links'],
          ['/me/accounts', 'link', 'Connected accounts', 'Google Calendar and Meet, Zoom, WhatsApp'],
          ['/me/alerts', 'bell', 'Notifications', `Card visits ${me.notify.visits === 'off' ? 'off' : me.notify.visits} · briefing ${me.notify.briefing ? 'on' : 'off'}`],
          ['/me/scan', 'scan', 'Sign in on tsbcard.ng', 'Scan the code on the website’s sign-in page'],
          ['/card/orders', 'box', 'Orders', 'Delivery and proofs'],
        ] as const).map(([to, ic, t, s]) => (
          <Link key={to} to={to}><Icon n={ic} /><span className="list__main"><span className="list__t">{t}</span><span className="list__s">{s}</span></span><Icon n="chev" s={18} /></Link>
        ))}
        <a href={`${WP_URL}/account/`}><Icon n="globe" /><span className="list__main"><span className="list__t">Your account on tsbcard.ng</span><span className="list__s">Orders and referrals</span></span><Icon n="chev" s={18} /></a>
        <button onClick={() => auth.signOut()}><Icon n="out" /><span className="list__main"><span className="list__t">Sign out</span>{DEMO && <span className="list__s">Demo: shows the welcome screen</span>}</span></button>
      </nav>
    </div>
  );
}

function Coins() {
  const { me } = useApp();
  const r = useCoinRules(me.tier);
  const { data, error, reload } = useLoad(() => db.list<Coin>('coins', { order: ['created_at', false], limit: 200 }));
  return (
    <div className="screen">
      <Bar title="Coins" />
      <section>
        <div className="sec__h"><span className="k">Ways to earn</span></div>
        <ul className="list">
          {[['Welcome bonus', `+${r.welcome.toLocaleString('en-NG')}`], ...(r.monthly ? [[`${me.tier === 'premium' ? 'Premium' : 'Pro'} allowance`, `+${r.monthly} a month`]] : []), ['Daily streak', `+${r.daily} a day`], ['Community post', `+${r.post} · up to ${r.postCap} a day`]].map(([a, b]) => <li key={a}><span className="list__main">{a}</span><b className="amt"><GoldCoin s={16} />{b}</b></li>)}
        </ul>
        <p className="tiny">Coins unlock stories ({r.episode} coins an episode) and partner perks as they arrive. They never expire.{me.tier !== 'premium' && ' Premium members get a monthly allowance and pay less per episode.'}</p>
      </section>
      <section className="sec">
        <div className="sec__h"><span className="k">History</span></div>
        {!data ? (error ? <ErrorNote error={error} retry={reload} /> : <Skeleton rows={3} />) : (
          <ul className="list">{data.map((c) => <li key={c.id}><span className="list__main"><span className="list__t" style={{ fontWeight: 500 }}>{c.reason}</span><span className="list__s">{dayMonth(c.created_at)}</span></span><b className="amt"><GoldCoin s={16} />{c.amount > 0 ? '+' : ''}{c.amount.toLocaleString('en-NG')}</b></li>)}</ul>
        )}
      </section>
    </div>
  );
}

function ProfileEdit() {
  const { me, refreshMe, toast } = useApp();
  const [f, setF] = useState({ name: me.name, title: me.title, org: me.org, city: me.city, phone: me.phone, pseudonym: me.pseudonym });
  const { busy, err, run } = useAction();
  return (
    <div className="screen">
      <Bar title="Profile" />
      {([['name', 'Full name'], ['title', 'Title'], ['org', 'Organisation'], ['city', 'City'], ['phone', 'Phone'], ['pseudonym', 'Community pseudonym']] as const).map(([k, l]) => (
        <Field key={k} label={l}><input className="input" value={f[k]} onChange={(e) => setF({ ...f, [k]: e.target.value })} /></Field>
      ))}
      <p className="tiny" style={{ marginTop: 12 }}>This changes your page and the app. Printed cards stay as ordered.</p>
      <button className="btn btn--fill btn--block" style={{ marginTop: 18 }} disabled={busy} onClick={() => run(async () => { await db.update('profiles', { id: me.id }, f); await refreshMe(); toast('Saved.'); })}>Save</button>
      {err && <p className="err">{err}</p>}
    </div>
  );
}

/** Pro: name@tsbcard.ng, forwarded to Gmail/Yahoo. Premium: connect your own mailbox. */
function Email() {
  const { me, refreshMe, toast } = useApp();
  const [fwd, setFwd] = useState(me.forward_to);
  const [box, setBox] = useState({ address: me.mailbox?.address || '', host: me.mailbox?.host || '', port: String(me.mailbox?.port || 465), user: me.mailbox?.user || '', pass: '' });
  const { busy, err, run } = useAction();
  const address = `${me.email_handle}@tsbcard.ng`;
  return (
    <div className="screen">
      <Bar title="Email" />
      {me.tier === 'pro' || !me.mailbox ? (
        <div className="tile">
          <p className="k">{me.tier === 'pro' ? 'Your TSB address' : 'Included TSB address'}</p>
          <p className="h3" style={{ marginTop: 6, wordBreak: 'break-all' }}>{me.email_handle ? address : 'Not set'}</p>
          <p className="small" style={{ marginTop: 6 }}>Send and reply from the app as {address}. Everything that arrives is kept here and forwarded to your own inbox.</p>
          <Field label="Forward a copy to"><input className="input" type="email" placeholder="you@gmail.com" value={fwd} onChange={(e) => setFwd(e.target.value)} /></Field>
          <button className="btn btn--sm" style={{ marginTop: 12 }} disabled={busy} onClick={() => run(async () => { await db.update('profiles', { id: me.id }, { forward_to: fwd.trim() }); await refreshMe(); toast(fwd ? `Forwarding to ${fwd}.` : 'Forwarding off.'); })}>Save forwarding</button>
        </div>
      ) : null}

      {me.tier === 'premium' ? (
        <section className="sec">
          <div className="sec__h"><span className="k">Your own mailbox</span></div>
          <p className="small" style={{ margin: '10px 0 4px' }}>Use you@yourdomain.com in the app. Works with Google Workspace, Microsoft 365, Zoho or any mailbox with SMTP. For Google and Microsoft, use an app password.</p>
          <Field label="Email address"><input className="input" type="email" value={box.address} onChange={(e) => setBox({ ...box, address: e.target.value })} /></Field>
          <div className="grid2" style={{ gridTemplateColumns: '2fr 1fr', marginTop: 14 }}>
            <Field label="SMTP server"><input className="input" placeholder="smtp.gmail.com" value={box.host} onChange={(e) => setBox({ ...box, host: e.target.value })} /></Field>
            <Field label="Port"><input className="input" inputMode="numeric" value={box.port} onChange={(e) => setBox({ ...box, port: e.target.value })} /></Field>
          </div>
          <Field label="Username"><input className="input" value={box.user} onChange={(e) => setBox({ ...box, user: e.target.value })} /></Field>
          <Field label="Password or app password"><input className="input" type="password" value={box.pass} onChange={(e) => setBox({ ...box, pass: e.target.value })} /></Field>
          <button className="btn btn--fill btn--block" style={{ marginTop: 16 }} disabled={busy} onClick={() => run(async () => { await server('mail?a=mailbox', { a: 'mailbox', ...box }); await refreshMe(); toast('Mailbox connected.'); })}>{busy ? 'Checking…' : me.mailbox ? 'Update mailbox' : 'Connect mailbox'}</button>
          {me.mailbox && <button className="btn btn--ghost btn--block" onClick={() => run(async () => { await server('mail?a=mailbox', { a: 'mailbox', remove: '1' }); await refreshMe(); })}>Disconnect</button>}
        </section>
      ) : (
        <p className="tiny" style={{ marginTop: 14 }}>On Premium you can connect your own domain instead. <Link className="u" to="/card/upgrade">See Premium</Link></p>
      )}
      {err && <p className="err">{err}</p>}
      <p className="tiny" style={{ marginTop: 16 }}>TSB only shows conversations that started on your page or at your TSB address. It never reads the rest of your inbox.</p>
    </div>
  );
}

/** D3: when people can book you, and the links guests get. */
function BookingPage() {
  const { me, refreshMe, toast } = useApp();
  const [h, setH] = useState(me.hours);
  const [links, setLinks] = useState({ meet_link: me.meet_link, zoom_link: me.zoom_link });
  const { busy, err, run } = useAction();
  const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  const toggle = <K extends 'days' | 'lengths' | 'platforms'>(k: K, v: Profile['hours'][K][number]) => {
    const list = h[k] as (typeof v)[];
    setH({ ...h, [k]: list.includes(v) ? list.filter((x) => x !== v) : [...list, v].sort() });
  };
  return (
    <div className="screen">
      <Bar title="Booking page" />
      <p className="small">People book you from your page, in West Africa Time. Bookings land here and in your inbox with a calendar invite.</p>
      <p className="k" style={{ marginTop: 20 }}>Days</p>
      <div className="row-gap" style={{ marginTop: 8 }}>{DAYS.map((d, i) => <button key={d} className="chip" aria-pressed={h.days.includes(i)} onClick={() => toggle('days', i)}>{d}</button>)}</div>
      <div className="grid2" style={{ marginTop: 16 }}>
        <Field label="From"><input className="input" type="time" value={h.start} onChange={(e) => setH({ ...h, start: e.target.value })} /></Field>
        <Field label="To"><input className="input" type="time" value={h.end} onChange={(e) => setH({ ...h, end: e.target.value })} /></Field>
      </div>
      <p className="k" style={{ marginTop: 20 }}>Lengths</p>
      <div className="row-gap" style={{ marginTop: 8 }}>{[15, 30, 60].map((n) => <button key={n} className="chip" aria-pressed={h.lengths.includes(n)} onClick={() => toggle('lengths', n)}>{n} min</button>)}</div>
      <p className="k" style={{ marginTop: 20 }}>Guests choose</p>
      <div className="row-gap" style={{ marginTop: 8 }}>{[['meet', 'Google Meet'], ['zoom', 'Zoom']].map(([k, l]) => <button key={k} className="chip" aria-pressed={h.platforms.includes(k)} onClick={() => toggle('platforms', k)}>{l}</button>)}</div>
      <Field label="Your Google Meet link" hint="Your personal meeting link. Guests get it in their invite."><input className="input" type="url" placeholder="https://meet.google.com/…" value={links.meet_link} onChange={(e) => setLinks({ ...links, meet_link: e.target.value })} /></Field>
      <Field label="Your Zoom link"><input className="input" type="url" placeholder="https://zoom.us/j/…" value={links.zoom_link} onChange={(e) => setLinks({ ...links, zoom_link: e.target.value })} /></Field>
      <button className="btn btn--fill btn--block" style={{ marginTop: 20 }} disabled={busy || !h.days.length || !h.lengths.length || !h.platforms.length}
        onClick={() => run(async () => { await db.update('profiles', { id: me.id }, { hours: h, ...links }); await refreshMe(); toast('Saved.'); })}>Save</button>
      {err && <p className="err">{err}</p>}
    </div>
  );
}

function AlertSettings() {
  const { me, refreshMe } = useApp();
  const [n, setN] = useState(me.notify);
  const save = async (next: typeof n) => { setN(next); await db.update('profiles', { id: me.id }, { notify: next }); refreshMe(); };
  return (
    <div className="screen">
      <Bar title="Notifications" />
      <p className="k">Card visits</p>
      <div style={{ marginTop: 8 }}><Seg value={n.visits === 'off' ? 'off' : 'daily'} onChange={(v) => save({ ...n, visits: v })} options={[['daily', 'Daily summary'], ['off', 'Off']]} /></div>
      <p className="tiny" style={{ marginTop: 6 }}>Visits arrive as a summary, never one by one.</p>
      <div className="list" style={{ marginTop: 16 }}>
        {([['emails', 'Emails from your page', 'Straight away'], ['meetings', 'Meetings booked', 'Straight away'], ['briefing', 'Morning business briefing', 'Every day at 7:30']] as const).map(([k, t, s]) => (
          <div className="pill-row" key={k}><span className="list__main"><span className="list__t">{t}</span><span className="list__s">{s}</span></span><Switch on={n[k]} onChange={(v) => save({ ...n, [k]: v })} label={t} /></div>
        ))}
        <div className="pill-row"><span className="list__main"><span className="list__t">Quiet hours</span><span className="list__s">No pushes from 22:00 to 07:00</span></span><Switch on={!!n.quiet} onChange={(v) => save({ ...n, quiet: v })} label="Quiet hours" /></div>
        <div className="pill-row"><span className="list__main"><span className="list__t">Private reminders</span><span className="list__s">Always shown as “You have a reminder”, never the details</span></span><Icon n="lock" s={18} /></div>
      </div>
      <PushSwitch />
    </div>
  );
}

/** Web push on this phone. On iPhone it needs the app added to the Home Screen first. */
function PushSwitch() {
  const { toast } = useApp();
  const key = import.meta.env.VITE_VAPID_PUBLIC_KEY as string | undefined;
  const [on, setOn] = useState(() => typeof Notification !== 'undefined' && Notification.permission === 'granted');
  const { busy, err, run } = useAction();
  const enable = () => run(async () => {
    if (!('serviceWorker' in navigator) || !('PushManager' in window)) throw new Error('This browser can’t show notifications. On iPhone, add TSB App to your Home Screen first (Share → Add to Home Screen).');
    if (!key) throw new Error(DEMO ? 'Demo: push turns on once the app is live.' : 'Push isn’t switched on yet (VITE_VAPID_PUBLIC_KEY).');
    if ((await Notification.requestPermission()) !== 'granted') throw new Error('Notifications are blocked. Allow them in your browser settings.');
    const reg = await navigator.serviceWorker.ready;
    const raw = atob(key.replace(/-/g, '+').replace(/_/g, '/') + '='.repeat((4 - (key.length % 4)) % 4));
    const sub = (await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: Uint8Array.from(raw, (c) => c.charCodeAt(0)) })).toJSON();
    await db.upsert('push_subs', { endpoint: sub.endpoint, keys: sub.keys });
    setOn(true); toast('Notifications on for this phone.');
  });
  return (
    <div className="tile" style={{ marginTop: 20 }}>
      <p style={{ fontWeight: 600 }}>Notifications on this phone</p>
      <p className="small" style={{ marginTop: 4 }}>{on ? 'On. Emails and meetings arrive straight away; visits as one summary.' : 'Get emails, meetings and your visit summary as phone notifications.'}</p>
      {!on && <button className="btn btn--sm" style={{ marginTop: 12 }} disabled={busy} onClick={enable}>Turn on</button>}
      {err && <p className="err">{err}</p>}
    </div>
  );
}

// ---------- J3: buy coins. Web: Paystack. Native builds swap this for App Store / Play billing. ----------
function BuyCoins() {
  const { toast } = useApp();
  const ref = new URLSearchParams(location.search).get('ref');
  const { data } = useLoad(() => server<{ bundles: Bundle[]; on: boolean }>('coins?a=bundles', {}));
  const [pick, setPick] = useState('b2');
  const { busy, err, run } = useAction();
  const { data: done } = useLoad(async () => (ref ? server<{ coins: number }>('coins?a=verify', { reference: ref }).then((r) => { toast(`${r.coins.toLocaleString('en-NG')} coins added.`); return r.coins; }).catch(() => -1) : 0), [ref]);
  const b = data?.bundles.find((x) => x.id === pick);
  return (
    <div className="screen">
      <Bar title="Buy coins" back="/me" />
      {done && done > 0 ? <div className="tile" style={{ marginBottom: 16 }}><p style={{ fontWeight: 600 }}>{done.toLocaleString('en-NG')} coins added.</p></div> : null}
      {done === -1 && <p className="err" style={{ marginBottom: 12 }}>We couldn’t confirm that payment yet. If you were charged, the coins arrive within a few minutes.</p>}
      {!data ? <Skeleton rows={4} /> : (
        <>
          <div className="stack" style={{ ['--s' as string]: '8px' }} role="radiogroup" aria-label="Bundles">
            {data.bundles.map((x, i) => (
              <button key={x.id} role="radio" aria-checked={x.id === pick} className="tile" onClick={() => setPick(x.id)} style={{ width: '100%', display: 'flex', alignItems: 'center', gap: 12, textAlign: 'left', cursor: 'pointer', borderColor: x.id === pick ? 'var(--gold)' : undefined, color: 'inherit' }}>
                <CoinStack n={i + 1} s={30} />
                <span className="list__main"><span className="list__t">{x.coins.toLocaleString('en-NG')} coins</span>{x.popular && <span className="k k--gold">Popular</span>}</span>
                <b>{naira(x.naira)}</b>
              </button>
            ))}
          </div>
          <button className="btn btn--fill btn--block" style={{ marginTop: 18 }} disabled={busy || !b} onClick={() => run(async () => { const r = await server<{ url: string }>('coins?a=buy', { bundle: pick }); location.href = r.url; })}>Pay {b ? naira(b.naira) : ''}</button>
          {err && <p className="err">{err}</p>}
          <p className="tiny" style={{ marginTop: 12 }}>Paid securely with Paystack: card, bank transfer or USSD. Coins never expire. Earn them free too: daily streak and Community posts.</p>
        </>
      )}
    </div>
  );
}

// ---------- D4: connected accounts ----------
function Accounts() {
  const { me, toast } = useApp();
  const status = new URLSearchParams(location.search).get('google');
  const { data, reload } = useLoad(() => db.list<{ provider: string; email: string }>('connections'));
  const google = data?.find((c) => c.provider === 'google');
  const { busy, err, run } = useAction();
  return (
    <div className="screen">
      <Bar title="Connected accounts" back="/me" />
      {status === 'on' && <p className="ok" style={{ marginBottom: 12 }}>Google Calendar is connected.</p>}
      {status === 'failed' && <p className="err" style={{ marginBottom: 12 }}>Google didn’t connect. Please try again.</p>}
      <div className="list">
        <div className="pill-row">
          <Icon n="cal" />
          <span className="list__main"><span className="list__t">Google Calendar and Meet</span><span className="list__s">{google ? `Connected${google.email ? ` as ${google.email}` : ''}. Bookings go in your calendar with a Meet link, and busy times are hidden from your page.` : 'Bookings from your page go into your calendar with their own Meet link.'}</span></span>
          {google
            ? <button className="btn btn--sm" disabled={busy} onClick={() => run(async () => { await server('google?a=disconnect', {}); await reload(); toast('Google disconnected.'); })}>Disconnect</button>
            : <button className="btn btn--sm" disabled={busy} onClick={() => run(async () => { const r = await server<{ url: string }>('google?a=start', {}); location.href = r.url; })}>Connect</button>}
        </div>
        <Link to="/me/meetings" className="pill-row"><Icon n="video" /><span className="list__main"><span className="list__t">Zoom</span><span className="list__s">{me.zoom_link ? 'Your Zoom link is added' : 'Add your personal meeting link'}</span></span><Icon n="chev" s={18} /></Link>
        <Link to="/me/profile" className="pill-row"><Icon n="wa" /><span className="list__main"><span className="list__t">WhatsApp</span><span className="list__s">{me.phone ? `Chat buttons use ${me.phone}` : 'Add your number'}</span></span><Icon n="chev" s={18} /></Link>
        <div className="pill-row"><Icon n="mail" /><span className="list__main"><span className="list__t">Gmail</span><span className="list__s">Email from your page already reaches your inbox through your TSB address. Two-way Gmail sync comes after Google’s review.</span></span></div>
      </div>
      {err && <p className="err">{err}</p>}
      <p className="tiny" style={{ marginTop: 14 }}>TSB only shows conversations that started on your page. It never reads the rest of your inbox.</p>
    </div>
  );
}

function Notifications() {
  const { setUnread } = useApp();
  const nav = useNavigate();
  const { data, error, reload } = useLoad(async () => {
    const list = await db.list<Note>('notifications', { order: ['created_at', false], limit: 100 });
    const unread = list.filter((x) => !x.read_at);
    if (unread.length) { await Promise.all(unread.map((x) => db.update('notifications', { id: x.id }, { read_at: new Date().toISOString() }))); setUnread(0); }
    return list;
  });
  const icon: Record<string, string> = { email: 'mail', booking: 'cal', visits: 'card', details: 'user', coins: 'star', private: 'lock', order: 'box', exchange: 'swap', rsvp: 'cal', briefing: 'compass' };
  return (
    <div className="screen">
      <Bar title="Notifications" />
      {!data ? (error ? <ErrorNote error={error} retry={reload} /> : <Skeleton />) : data.length ? (
        <div className="list">
          {data.map((x) => (
            <button key={x.id} onClick={() => x.link && nav(x.link)} style={{ alignItems: 'flex-start' }}>
              <span className="av av--sm">{x.kind === 'coins' ? <GoldCoin s={20} /> : <Icon n={icon[x.kind] || 'bell'} s={16} />}</span>
              <span className="list__main"><span style={{ display: 'block', fontWeight: x.read_at ? 400 : 600, fontSize: 15 }}>{x.kind === 'private' ? 'You have a reminder.' : x.text}</span><span className="tiny">{ago(x.created_at)}</span></span>
            </button>
          ))}
        </div>
      ) : <Empty title="All quiet."><p className="small">Emails, bookings and card activity show up here.</p></Empty>}
    </div>
  );
}

/** Scan the QR on tsbcard.ng/account to sign in there. */
function ScanWebsite() {
  const nav = useNavigate();
  const [err, setErr] = useState('');
  return (
    <div className="screen">
      <Bar title="Sign in on tsbcard.ng" />
      <Scanner hint="Point at the code on the website" onCode={(t) => {
        const sid = t.match(/[?&]s=([A-Za-z0-9]{20,64})/)?.[1];
        if (sid) nav(`/approve?s=${sid}`); else setErr('That isn’t a TSB sign-in code. Open tsbcard.ng/account on your computer.');
      }} />
      <p className="small" style={{ marginTop: 18 }}>On your computer, open tsbcard.ng/account and choose “Sign in with the app”. Then scan the code here.</p>
      {err && <p className="err">{err}</p>}
    </div>
  );
}

function Approve() {
  const { me } = useApp();
  const nav = useNavigate();
  const sid = new URLSearchParams(useLocation().search).get('s') || '';
  const [done, setDone] = useState(false);
  const { busy, err, run } = useAction();
  return (
    <div className="screen" style={{ paddingTop: 'max(32px, env(safe-area-inset-top))' }}>
      <Icon n="globe" s={40} w={1.3} />
      <h1 className="h1" style={{ marginTop: 16 }}>{done ? 'You’re signed in on tsbcard.ng.' : 'Sign in on tsbcard.ng?'}</h1>
      <p className="lede" style={{ marginTop: 10 }}>{done ? 'You can go back to your computer.' : `This signs ${me.name} in to the website on the computer showing the code. Only approve if that’s you, right now.`}</p>
      {!done && (
        <div className="btns" style={{ marginTop: 24 }}>
          <button className="btn btn--fill btn--block" disabled={busy || !sid} onClick={() => run(async () => { await server('me', { a: 'web-signin', sid }); setDone(true); })}>{busy ? 'Approving…' : 'Yes, sign me in'}</button>
          <button className="btn btn--block" onClick={() => nav('/me')}>No, cancel</button>
        </div>
      )}
      {done && <button className="btn btn--block" style={{ marginTop: 24 }} onClick={() => nav('/')}>Done</button>}
      {err && <p className="err">{err}</p>}
    </div>
  );
}
