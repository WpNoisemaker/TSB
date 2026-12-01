// The therapist's area. A therapist account (added by TSB in Admin → Therapy) sees only this:
// their sessions and the chat with each client, their weekly times, and earnings with withdrawals.
// None of the member screens (card, network, coins, community) are reachable from here.
import { useEffect, useState } from 'react';
import { Navigate, NavLink, Route, Routes, useLocation, useNavigate, useParams } from 'react-router-dom';
import { auth, db, server, DEMO } from '../lib/data';
import type { Profile, TherapyMessage } from '../lib/types';
import { dayMonth, naira, time, weekday } from '../lib/format';
import { Bar, Empty, ErrorNote, Field, Icon, Seg, Skeleton, useAction, useLoad, useToast } from '../ui/kit';

type Slot = { day: number; start: string };
type Sess = { id: string; client: string; client_name: string; starts_at: string; minutes: number; status: 'booked' | 'cancelled' };
type Payout = { id: string; amount: number; status: 'requested' | 'paid' | 'declined'; note: string; created_at: string };
type Home = {
  me: { id: string; name: string; credentials: string; bio: string; slots: Slot[]; active: boolean };
  pay: { rate: number; bank_name: string; account_number: string; account_name: string };
  sessions: Sess[]; payouts: Payout[];
  earned: number; paid: number; pending: number; available: number; sessionsDone: number;
};

const DAYS = ['', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
const api = <T = Home,>(a: string, b: Record<string, unknown> = {}) => server<T>('me', { a, ...b });
const startOf = (s: Sess) => Date.parse(s.starts_at);
const endOf = (s: Sess) => startOf(s) + s.minutes * 60000;
const isLive = (s: Sess, now = Date.now()) => s.status === 'booked' && now >= startOf(s) - 5 * 60000 && now <= endOf(s);

const NAV: [string, string, string][] = [['/', 'Sessions', 'cal'], ['/times', 'Times', 'clock'], ['/earnings', 'Earnings', 'wallet']];

export default function Therapist({ me }: { me: Profile }) {
  const { data, error, reload } = useLoad(() => api('th-home'));
  const { msg, show } = useToast();
  const { pathname } = useLocation();
  useEffect(() => { document.title = 'TSB · Therapist'; }, []);
  const top = NAV.some(([to]) => to === pathname);
  const on = (to: string) => (to === '/' ? pathname === '/' : pathname.startsWith(to));
  return (
    <div className="app app--tabs">
      <nav className="rail" aria-label="Therapist">
        <span className="logo">TSB<i /></span>
        {NAV.map(([to, label, icon]) => <NavLink key={to} to={to} aria-current={on(to) ? 'page' : undefined}><Icon n={icon} />{label}</NavLink>)}
        <p className="rail__foot">Therapist account · {me.name}</p>
      </nav>
      <main className="main">
        {error && <div className="screen"><ErrorNote error={error} retry={reload} /></div>}
        {!data && !error && <Skeleton />}
        {data && (
          <Routes>
            <Route path="/" element={<Sessions d={data} />} />
            <Route path="/session/:id" element={<Chat d={data} me={me} />} />
            <Route path="/times" element={<Times d={data} saved={reload} toast={show} />} />
            <Route path="/earnings" element={<Earnings d={data} reload={reload} toast={show} />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        )}
      </main>
      {top && (
        <nav className="tabs" aria-label="Therapist" style={{ gridTemplateColumns: 'repeat(3, 1fr)' }}>
          {NAV.map(([to, label, icon]) => (
            <NavLink key={to} to={to} className="tab" aria-current={on(to) ? 'page' : undefined}><Icon n={icon} s={22} /><span>{label}</span></NavLink>
          ))}
        </nav>
      )}
      {DEMO && <p className="tiny" style={{ position: 'fixed', left: '50%', transform: 'translateX(-50%)', top: 0, zIndex: 40, background: 'var(--gold)', color: 'var(--ink)', padding: '1px 6px', fontSize: 9, fontWeight: 700, letterSpacing: '.1em' }}>DEMO</p>}
      {msg && <div className="toast" role="status">{msg}</div>}
    </div>
  );
}

function Top({ title, d }: { title: string; d: Home }) {
  return (
    <div className="top" style={{ alignItems: 'flex-start' }}>
      <div>
        <h1 className="h1" style={{ fontSize: 30 }}>{title}</h1>
        <p className="small" style={{ marginTop: 4 }}>{d.me.name}{d.me.active ? '' : ' · not taking bookings'}</p>
      </div>
      <button className="u small" style={{ background: 'none', border: 0, color: 'inherit', cursor: 'pointer', marginTop: 10 }} onClick={() => auth.signOut()}>Sign out</button>
    </div>
  );
}

// ---------- Sessions ----------
function Sessions({ d }: { d: Home }) {
  const nav = useNavigate();
  const [view, setView] = useState<'next' | 'past'>('next');
  const now = Date.now();
  const next = d.sessions.filter((s) => s.status === 'booked' && endOf(s) >= now);
  const past = d.sessions.filter((s) => endOf(s) < now || s.status === 'cancelled').reverse();
  const live = next.find((s) => isLive(s, now));
  const list = view === 'next' ? next : past;
  return (
    <div className="screen">
      <Top title="Sessions" d={d} />
      {live ? (
        <button className="tile tile--dark bk" style={{ width: '100%', textAlign: 'left', cursor: 'pointer', font: 'inherit' }} onClick={() => nav(`/session/${live.id}`)}>
          <span className="tag tag--gold">Live</span>
          <p className="h3" style={{ marginTop: 10 }}>{live.client_name} is in session now</p>
          <p className="small" style={{ marginTop: 4 }}>{time(live.starts_at)} · {live.minutes} min. Tap to open the chat.</p>
        </button>
      ) : (
        <div className="tile">
          <p className="k">Coming up</p>
          <p className="h2" style={{ marginTop: 6 }}>{next.length ? `${weekday(next[0].starts_at)} ${dayMonth(next[0].starts_at)} · ${time(next[0].starts_at)}` : 'Nothing booked'}</p>
          <p className="small" style={{ marginTop: 4 }}>{next.length ? `${next[0].client_name}, then ${next.length - 1} more` : d.me.slots.length ? 'Members book from your weekly times.' : 'Add your weekly times so members can book you.'}</p>
        </div>
      )}
      <div style={{ marginTop: 20 }}><Seg value={view} onChange={setView} options={[['next', `Upcoming · ${next.length}`], ['past', 'Past']]} /></div>
      <div className="list" style={{ marginTop: 8 }}>
        {list.map((s) => (
          <button key={s.id} onClick={() => nav(`/session/${s.id}`)} disabled={s.status === 'cancelled'}>
            <span className="av av--time">{weekday(s.starts_at)}<b>{dayMonth(s.starts_at).split(' ')[0]}</b></span>
            <span className="list__main"><span className="list__t">{s.client_name}</span><span className="list__s">{time(s.starts_at)} · {s.minutes} min · {s.status === 'cancelled' ? 'Cancelled' : isLive(s, now) ? 'Live now' : endOf(s) < now ? 'Done' : 'Booked'}</span></span>
            {isLive(s, now) ? <span className="tag tag--gold">Live</span> : <Icon n="chev" s={18} />}
          </button>
        ))}
        {!list.length && <Empty title={view === 'next' ? 'No sessions booked yet.' : 'No past sessions.'} />}
      </div>
      <p className="tiny" style={{ marginTop: 14 }}>Clients appear by first name only. Chats are private between you and your client; TSB staff don’t read them.</p>
    </div>
  );
}

// ---------- One session: the chat with the client ----------
function Chat({ d, me }: { d: Home; me: Profile }) {
  const { id } = useParams();
  const nav = useNavigate();
  const s = d.sessions.find((x) => x.id === id);
  const { data, setData, reload } = useLoad(() => db.list<TherapyMessage>('therapy_messages', { eq: { session_id: id }, order: ['created_at', true] }), [id]);
  const [now, setNow] = useState(Date.now());
  const [text, setText] = useState('');
  const { busy, err, run } = useAction();
  const live = !!s && isLive(s, now);
  useEffect(() => { const i = setInterval(() => { setNow(Date.now()); if (live) reload(); }, live ? 4000 : 30000); return () => clearInterval(i); }, [live, reload]);
  if (!s) return <Navigate to="/" replace />;
  const start = startOf(s), end = endOf(s), left = Math.max(0, end - now);
  const send = async () => {
    const body = text.trim();
    if (!body) return;
    setText('');
    const m = await db.insert<TherapyMessage>('therapy_messages', { session_id: s.id, body, sender: me.id });
    setData([...(data || []), m]);
  };
  const upcoming = s.status === 'booked' && now < start;
  return (
    <div className="screen">
      <Bar title={s.client_name} back="/" />
      <p className="k" style={{ textAlign: 'center' }}>
        {s.status === 'cancelled' ? 'Cancelled' : live ? (now < start ? `Starts in ${Math.ceil((start - now) / 60000)} min` : `${Math.floor(left / 60000)}:${String(Math.floor((left % 60000) / 1000)).padStart(2, '0')} left`) : now > end ? 'Session ended · read only' : `${weekday(s.starts_at)} ${dayMonth(s.starts_at)} at ${time(s.starts_at)} · ${s.minutes} min`}
      </p>
      <div className="chat">{(data || []).map((m) => <p key={m.id} className={m.sender === me.id ? 'me' : ''}>{m.body}</p>)}</div>
      {data && !data.length && <p className="small" style={{ textAlign: 'center', marginTop: 24 }}>No messages yet.</p>}
      {live ? (
        <form style={{ display: 'flex', gap: 8, marginTop: 14 }} onSubmit={(e) => { e.preventDefault(); send(); }}>
          <input className="input" value={text} onChange={(e) => setText(e.target.value)} placeholder={`Write to ${s.client_name}`} aria-label="Message" />
          <button className="btn btn--fill" aria-label="Send"><Icon n="send" s={18} /></button>
        </form>
      ) : <p className="tiny" style={{ marginTop: 14, textAlign: 'center' }}>{now > end ? 'The chat locked when the session ended.' : 'The chat opens 5 minutes before the session.'}</p>}
      {upcoming && !live && (
        <button className="btn btn--ghost btn--block" style={{ marginTop: 24 }} disabled={busy}
          onClick={() => confirm(`Cancel ${s.client_name}’s session? They’ll be told, and the time goes back to them.`) && run(async () => { await api('th-cancel', { id: s.id }); s.status = 'cancelled'; nav('/'); })}>
          {busy ? 'Cancelling' : 'Cancel this session'}
        </button>
      )}
      {err && <p className="err" role="alert">{err}</p>}
    </div>
  );
}

// ---------- Weekly times ----------
function Times({ d, saved, toast }: { d: Home; saved: () => void; toast: (s: string) => void }) {
  const [slots, setSlots] = useState<Slot[]>(d.me.slots || []);
  const [day, setDay] = useState('1');
  const [start, setStart] = useState('18:00');
  const { busy, err, run } = useAction();
  const sorted = [...slots].sort((a, b) => a.day - b.day || a.start.localeCompare(b.start));
  const changed = JSON.stringify(sorted) !== JSON.stringify([...(d.me.slots || [])].sort((a, b) => a.day - b.day || a.start.localeCompare(b.start)));
  const add = () => { if (!slots.some((s) => s.day === Number(day) && s.start === start)) setSlots([...slots, { day: Number(day), start }]); };
  return (
    <div className="screen">
      <Top title="Your times" d={d} />
      <p className="small">Members can book a 50-minute session at any of these times, up to two weeks ahead. Lagos time.</p>
      <ul className="list" style={{ marginTop: 12 }}>
        {sorted.map((s) => (
          <li key={`${s.day}${s.start}`}>
            <span className="list__main"><span className="list__t">{DAYS[s.day]} · {s.start}</span><span className="list__s">Every week, 50 minutes</span></span>
            <button className="btn btn--sm btn--ghost" aria-label={`Remove ${DAYS[s.day]} ${s.start}`} onClick={() => setSlots(slots.filter((x) => x !== s))}><Icon n="close" s={16} /></button>
          </li>
        ))}
        {!sorted.length && <li><span className="small">No times yet.</span></li>}
      </ul>
      <Field label="Add a time">
        <div style={{ display: 'flex', gap: 8 }}>
          <select className="input" aria-label="Day" value={day} onChange={(e) => setDay(e.target.value)} style={{ flex: 1 }}>{DAYS.slice(1).map((x, i) => <option key={x} value={i + 1}>{x}</option>)}</select>
          <input className="input" aria-label="Start time" type="time" value={start} onChange={(e) => setStart(e.target.value)} style={{ flex: 1 }} />
          <button type="button" className="btn" onClick={add}><Icon n="plus" s={16} />Add</button>
        </div>
      </Field>
      {err && <p className="err" role="alert">{err}</p>}
      <button className="btn btn--fill btn--block" style={{ marginTop: 18 }} disabled={busy || !changed} onClick={() => run(async () => { await api('th-slots', { slots }); toast('Times saved.'); saved(); })}>{busy ? 'Saving' : 'Save times'}</button>
      <p className="tiny" style={{ marginTop: 12 }}>Sessions already booked stay booked when you remove a time. To pause bookings altogether, message TSB.</p>
    </div>
  );
}

// ---------- Earnings and withdrawals ----------
function Earnings({ d, reload, toast }: { d: Home; reload: () => void; toast: (s: string) => void }) {
  const [bank, setBank] = useState(!d.pay.account_number);
  const [amount, setAmount] = useState(String(d.available || ''));
  const { busy, err, run } = useAction();
  const open = d.payouts.find((p) => p.status === 'requested');
  return (
    <div className="screen">
      <Top title="Earnings" d={d} />
      <div className="tile tile--dark bk">
        <p className="k" style={{ color: 'var(--sub)' }}>Available to withdraw</p>
        <p className="big" style={{ marginTop: 6, fontSize: 40 }}>{naira(d.available)}</p>
        <p className="small" style={{ marginTop: 4 }}>{d.pay.rate ? `${naira(d.pay.rate)} per session, set by TSB` : 'TSB hasn’t set your session rate yet.'}</p>
      </div>
      <div className="stats" style={{ marginTop: 8 }}>
        <div className="stat tile"><b>{d.sessionsDone}</b><span>Sessions done</span></div>
        <div className="stat tile"><b style={{ fontSize: 20 }}>{naira(d.earned)}</b><span>Earned</span></div>
        <div className="stat tile"><b style={{ fontSize: 20 }}>{naira(d.paid)}</b><span>Paid out</span></div>
      </div>

      <section className="sec">
        <div className="sec__h"><span className="k">Withdraw</span></div>
        {open ? (
          <p className="small">You asked for {naira(open.amount)} on {dayMonth(open.created_at)}. TSB pays to your bank and you’ll get a notification.</p>
        ) : bank ? null : (
          <>
            <Field label="Amount (₦)"><input className="input" inputMode="numeric" value={amount} onChange={(e) => setAmount(e.target.value.replace(/\D/g, ''))} /></Field>
            <button className="btn btn--fill btn--block" style={{ marginTop: 12 }} disabled={busy || !d.available || Number(amount) < 1000}
              onClick={() => run(async () => { await api('th-withdraw', { amount: Number(amount) }); toast('Request sent to TSB.'); reload(); })}>
              {d.available < 1000 ? 'Withdraw from ₦1,000' : busy ? 'Sending' : `Withdraw ${naira(Number(amount) || 0)}`}
            </button>
            <p className="tiny" style={{ marginTop: 8 }}>To {d.pay.account_name}, {d.pay.bank_name} ····{d.pay.account_number.slice(-4)} · <button className="u tiny" style={{ background: 'none', border: 0, color: 'inherit', padding: 0, cursor: 'pointer' }} onClick={() => setBank(true)}>Change</button></p>
          </>
        )}
        {bank && !open && <BankForm d={d} done={() => { setBank(false); toast('Bank details saved.'); reload(); }} cancel={d.pay.account_number ? () => setBank(false) : undefined} />}
        {err && <p className="err" role="alert">{err}</p>}
      </section>

      <section className="sec">
        <div className="sec__h"><span className="k">Withdrawals</span></div>
        <ul className="list">
          {d.payouts.map((p) => (
            <li key={p.id}>
              <span className="list__main"><span className="list__t">{naira(p.amount)}</span><span className="list__s">{dayMonth(p.created_at)}{p.note ? ` · ${p.note}` : ''}</span></span>
              <span className={`tag${p.status === 'paid' ? ' tag--gold' : ''}`}>{p.status === 'requested' ? 'Waiting' : p.status === 'paid' ? 'Paid' : 'Declined'}</span>
            </li>
          ))}
          {!d.payouts.length && <li><span className="small">No withdrawals yet.</span></li>}
        </ul>
      </section>
      <p className="tiny" style={{ marginTop: 14 }}>A session counts once it has ended. Cancelled sessions don’t earn.</p>
    </div>
  );
}

function BankForm({ d, done, cancel }: { d: Home; done: () => void; cancel?: () => void }) {
  const [b, setB] = useState({ bank_name: d.pay.bank_name, account_number: d.pay.account_number, account_name: d.pay.account_name });
  const { busy, err, run } = useAction();
  return (
    <form onSubmit={(e) => { e.preventDefault(); run(async () => { await api('th-bank', b); done(); }); }}>
      <p className="small" style={{ marginBottom: 8 }}>Where TSB should pay you.</p>
      <Field label="Bank"><input className="input" required value={b.bank_name} onChange={(e) => setB({ ...b, bank_name: e.target.value })} placeholder="GTBank" /></Field>
      <Field label="Account number"><input className="input" required inputMode="numeric" maxLength={10} value={b.account_number} onChange={(e) => setB({ ...b, account_number: e.target.value.replace(/\D/g, '') })} /></Field>
      <Field label="Account name"><input className="input" required value={b.account_name} onChange={(e) => setB({ ...b, account_name: e.target.value })} /></Field>
      {err && <p className="err" role="alert">{err}</p>}
      <div className={`btns${cancel ? ' btns--2' : ''}`} style={{ marginTop: 12 }}>
        {cancel && <button type="button" className="btn" onClick={cancel}>Cancel</button>}
        <button className="btn btn--fill" disabled={busy || b.account_number.length !== 10}>{busy ? 'Saving' : 'Save bank details'}</button>
      </div>
    </form>
  );
}
