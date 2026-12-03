// J4 Private space (mood, journal, therapy), J5 therapy session, J6 Money. Kept apart from Network, notifications and your profile.
import { useEffect, useMemo, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { db, DEMO, server } from '../lib/data';
import type { Bill, Envelope, Goal, JournalEntry, Mood, Therapist, TherapyMessage, TherapySession } from '../lib/types';
import { dayMonth, lagosToday, naira, time, weekday } from '../lib/format';
import { Bar, Empty, ErrorNote, Field, Icon, Sheet, Skeleton, useAction, useApp, useLoad } from '../ui/kit';

export default function Private() {
  const { pathname } = useLocation();
  if (pathname.startsWith('/money')) return <Money />;
  // Therapy has its own address so members can reach the psychologists without the journal passcode.
  if (pathname.startsWith('/therapy')) return <TherapyPage />;
  return <Vault />;
}

function TherapyPage() {
  const nav = useNavigate();
  return <Therapy back={() => (history.length > 1 ? nav(-1) : nav('/me'))} />;
}

// ---------- The lock: a passcode that never leaves the phone. It also encrypts the journal. ----------
const enc = new TextEncoder(), dec = new TextDecoder();
const b64 = (b: ArrayBuffer | Uint8Array) => btoa(String.fromCharCode(...new Uint8Array(b)));
const unb64 = (s: string) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));
async function deriveKey(pass: string, salt: Uint8Array) {
  const base = await crypto.subtle.importKey('raw', enc.encode(pass), 'PBKDF2', false, ['deriveKey']);
  return crypto.subtle.deriveKey({ name: 'PBKDF2', salt: salt as BufferSource, iterations: 210000, hash: 'SHA-256' }, base, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
}
async function seal(key: CryptoKey, text: string) {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  return { iv: b64(iv), body: b64(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, enc.encode(text))) };
}
const open = async (key: CryptoKey, iv: string, body: string) => dec.decode(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: unb64(iv) as BufferSource }, key, unb64(body) as BufferSource));

let unlocked: CryptoKey | null = null; // for this visit only; gone when the app closes

function Vault() {
  const { me, refreshMe } = useApp();
  const [key, setKey] = useState<CryptoKey | null>(unlocked);
  const [pass, setPass] = useState('');
  const [pass2, setPass2] = useState('');
  const { busy, err, run } = useAction();
  const first = !me.vault;
  const go = () => run(async () => {
    if (!crypto.subtle) throw new Error('Private space needs a secure connection. Open the app at its https address.');
    if (!/^\d{6,}$/.test(pass)) throw new Error('Use at least 6 digits.');
    if (first) {
      if (pass !== pass2) throw new Error('The two passcodes don’t match.');
      const salt = crypto.getRandomValues(new Uint8Array(16));
      const k = await deriveKey(pass, salt);
      const check = await seal(k, 'tsb-private');
      await db.update('profiles', { id: me.id }, { vault: { salt: b64(salt), iv: check.iv, check: check.body } });
      await refreshMe();
      unlocked = k; setKey(k);
    } else {
      const k = await deriveKey(pass, unb64(me.vault!.salt));
      try { await open(k, me.vault!.iv, me.vault!.check); } catch { throw new Error('That passcode isn’t right.'); }
      unlocked = k; setKey(k);
    }
  });
  if (key) return <PrivateHome k={key} lock={() => { unlocked = null; setKey(null); setPass(''); }} />;
  return (
    <div className="screen">
      <Bar title="Private space" back="/me" />
      <div style={{ display: 'grid', placeItems: 'center', padding: '24px 0 8px' }}><Icon n="lock" s={36} /></div>
      <h1 className="h2" style={{ textAlign: 'center' }}>{first ? 'Set a passcode' : 'Enter your passcode'}</h1>
      <p className="small" style={{ textAlign: 'center', marginTop: 6 }}>{first ? 'Your journal is locked with it on this phone. TSB never sees it and can’t reset it, so keep it safe.' : 'Kept apart from your Network, notifications and profile.'}</p>
      <form onSubmit={(e) => { e.preventDefault(); go(); }} style={{ marginTop: 16 }}>
        <Field label="Passcode"><input className="input" type="password" inputMode="numeric" autoComplete={first ? 'new-password' : 'current-password'} value={pass} onChange={(e) => setPass(e.target.value.replace(/\D/g, ''))} autoFocus /></Field>
        {first && <Field label="Again"><input className="input" type="password" inputMode="numeric" autoComplete="new-password" value={pass2} onChange={(e) => setPass2(e.target.value.replace(/\D/g, ''))} /></Field>}
        <button className="btn btn--fill btn--block" style={{ marginTop: 16 }} disabled={busy}>{first ? 'Set passcode' : 'Open'}</button>
        {err && <p className="err">{err}</p>}
        {DEMO && <p className="tiny" style={{ marginTop: 10 }}>Demo: choose any 6 digits.</p>}
      </form>
    </div>
  );
}

function PrivateHome({ k, lock }: { k: CryptoKey; lock: () => void }) {
  const [tab, setTab] = useState<'home' | 'journal' | 'therapy'>('home');
  if (tab === 'journal') return <Journal k={k} back={() => setTab('home')} />;
  if (tab === 'therapy') return <Therapy back={() => setTab('home')} />;
  return <PrivateIndex lock={lock} go={setTab} />;
}

function PrivateIndex({ lock, go }: { lock: () => void; go: (t: 'journal' | 'therapy') => void }) {
  const { data: moods } = useLoad(() => db.list<Mood>('moods', { order: ['day', false], limit: 30 }));
  const days = Array.from({ length: 7 }, (_, i) => new Date(Date.now() - (6 - i) * 864e5).toISOString().slice(0, 10));
  const avg = moods?.length ? (moods.slice(0, 7).reduce((s, m) => s + m.score, 0) / Math.min(7, moods.length)).toFixed(1) : '–';
  return (
    <div className="screen">
      <Bar title="Private space" back="/me" right={<button className="bar__btn" aria-label="Lock" onClick={lock}><Icon n="lock" s={20} /></button>} />
      <div className="tile">
        <div style={{ display: 'flex', justifyContent: 'space-between' }}><p className="k">Mood · last 7 days</p><p className="k">Average {avg} of 5</p></div>
        <div className="bars" style={{ marginTop: 12 }} aria-hidden="true">{days.map((d) => { const m = moods?.find((x) => x.day === d); return <i key={d} className={m && m.score >= 4 ? 'hi' : ''} style={{ height: `${((m?.score || 0) / 5) * 100}%` }} />; })}</div>
        <div className="bars__d" aria-hidden="true">{days.map((d) => <span key={d}>{weekday(d + 'T12:00:00Z')[0]}</span>)}</div>
        <p className="tiny" style={{ marginTop: 10 }}>Check in on Today. Only you see this.</p>
      </div>
      <nav className="list" style={{ marginTop: 16 }}>
        <button onClick={() => go('journal')}><Icon n="edit" /><span className="list__main"><span className="list__t">Journal</span><span className="list__s">Encrypted on your phone with your passcode</span></span><Icon n="chev" s={18} /></button>
        <button onClick={() => go('therapy')}><Icon n="heart" /><span className="list__main"><span className="list__t">Therapy</span><span className="list__s">Private sessions with licensed psychologists</span></span><Icon n="chev" s={18} /></button>
      </nav>
      <p className="tiny" style={{ marginTop: 14 }}>Nothing here shows up in notifications, your Network or your page.</p>
    </div>
  );
}

function Journal({ k, back }: { k: CryptoKey; back: () => void }) {
  const { data, setData } = useLoad(async () => {
    const rows = await db.list<JournalEntry>('journal', { order: ['created_at', false], limit: 100 });
    return Promise.all(rows.map(async (r) => ({ ...r, text: await open(k, r.iv, r.body).catch(() => '(Locked with a different passcode)') })));
  });
  const [text, setText] = useState('');
  const save = async () => {
    if (!text.trim()) return;
    const s = await seal(k, text.trim());
    const row = await db.insert<JournalEntry>('journal', s);
    setData([{ ...row, text: text.trim() }, ...(data || [])]);
    setText('');
  };
  return (
    <div className="screen">
      <header className="bar"><button className="bar__btn" aria-label="Back" onClick={back}><Icon n="back" s={22} /></button><h1 className="bar__t">Journal</h1><span /></header>
      <textarea className="input" rows={5} placeholder="What’s on your mind?" value={text} onChange={(e) => setText(e.target.value)} aria-label="New entry" />
      <button className="btn btn--fill btn--block" style={{ marginTop: 10 }} disabled={!text.trim()} onClick={save}>Save entry</button>
      <div className="stack" style={{ ['--s' as string]: '10px', marginTop: 20 }}>
        {!data ? <Skeleton rows={2} /> : data.map((e) => <div key={e.id} className="note"><p className="tiny">{dayMonth(e.created_at)} · {time(e.created_at)}</p><p style={{ whiteSpace: 'pre-wrap', marginTop: 6 }}>{e.text}</p></div>)}
      </div>
    </div>
  );
}

// ---------- Therapy: book from your monthly time bank, chat during the session, archived after ----------
function Therapy({ back }: { back: () => void }) {
  const { me } = useApp();
  const { data, error, reload } = useLoad(async () => {
    // The list of psychologists comes from the server, so every active therapist TSB adds in Admin shows up
    // here no matter how the table's row-level security was set up.
    const [ts, ss] = await Promise.all([
      server<{ therapists: Therapist[]; off?: number }>('me', { a: 'therapists' }),
      db.list<TherapySession>('therapy_sessions', { order: ['starts_at', false] }),
    ]);
    return { ts: ts.therapists || [], off: ts.off || 0, ss };
  });
  const [chat, setChat] = useState<TherapySession | null>(null);
  const [book, setBook] = useState<Therapist | null>(null);
  if (error && !data) return <div className="screen"><header className="bar"><button className="bar__btn" aria-label="Back" onClick={back}><Icon n="back" s={22} /></button><h1 className="bar__t">Therapy</h1><span /></header><ErrorNote error={error} retry={reload} /></div>;
  if (!data) return <Skeleton />;
  if (chat) return <Session s={chat} t={data.ts.find((t) => t.id === chat.therapist)} back={() => setChat(null)} />;
  const month = lagosToday().slice(0, 7);
  const used = data.ss.filter((s) => s.status === 'booked' && s.client === me.id && s.starts_at.slice(0, 7) === month).reduce((n, s) => n + s.minutes, 0);
  const left = Math.max(0, me.therapy_minutes - used);
  const mine = me.is_therapist ? data.ss.filter((s) => s.therapist === me.id || s.client === me.id) : data.ss.filter((s) => s.client === me.id);
  return (
    <div className="screen">
      <header className="bar"><button className="bar__btn" aria-label="Back" onClick={back}><Icon n="back" s={22} /></button><h1 className="bar__t">Therapy</h1><span /></header>
      <div className="tile">
        <p className="k">This month</p>
        <p className="h2" style={{ marginTop: 6 }}>{Math.floor(left / 60) ? `${Math.floor(left / 60)}h ` : ''}{left % 60 ? `${left % 60}m ` : ''}{left ? 'left' : 'No time left'}</p>
        <p className="small" style={{ marginTop: 4 }}>{me.therapy_minutes ? `Of ${me.therapy_minutes / 60} hours. It renews on the 1st.` : 'Therapy time is added by TSB. Message us on WhatsApp to start.'}</p>
      </div>
      {mine.length > 0 && (
        <section className="sec">
          <div className="sec__h"><span className="k">{me.is_therapist ? 'Your clients’ sessions' : 'Your sessions'}</span></div>
          <div className="list">
            {mine.map((s) => {
              const live = Date.now() >= Date.parse(s.starts_at) - 5 * 60000 && Date.now() <= Date.parse(s.starts_at) + s.minutes * 60000;
              const past = Date.now() > Date.parse(s.starts_at) + s.minutes * 60000;
              return (
                <button key={s.id} onClick={() => setChat(s)} disabled={s.status === 'cancelled'}>
                  <span className="av av--time">{weekday(s.starts_at)}<b>{dayMonth(s.starts_at).split(' ')[0]}</b></span>
                  <span className="list__main"><span className="list__t">{data.ts.find((t) => t.id === s.therapist)?.name || 'Session'}</span><span className="list__s">{time(s.starts_at)} · {s.minutes} min · {s.status === 'cancelled' ? 'Cancelled' : live ? 'Live now' : past ? 'Archived' : 'Booked'}</span></span>
                  {live && <span className="tag tag--gold">Live</span>}
                </button>
              );
            })}
          </div>
        </section>
      )}
      {/* Shown to everyone, therapists included. Your own listing is marked, so TSB can check how a therapist looks. */}
      <section className="sec">
        <div className="sec__h"><span className="k">Psychologists</span></div>
        <div className="list">
          {data.ts.map((t) => (
            <button key={t.id} onClick={() => setBook(t)}>
              <span className="list__main"><span className="list__t">{t.name}{t.id === me.id && ' (you)'}</span><span className="list__s">{[t.credentials, t.bio].filter(Boolean).join('. ') || 'Psychologist'}</span></span>
              <Icon n="chev" s={18} />
            </button>
          ))}
          {!data.ts.length && <Empty title="Psychologists are being added.">{data.off ? <p className="small">{data.off === 1 ? 'One psychologist is' : `${data.off} psychologists are`} set up but not taking bookings yet.</p> : null}</Empty>}
        </div>
      </section>
      <p className="tiny" style={{ marginTop: 14 }}>Sessions are a private chat between you and your psychologist; TSB staff don’t read them. If you’re in danger right now, call 112.</p>
      <BookSheet t={book} left={left} onClose={() => setBook(null)} onBooked={() => { setBook(null); reload(); }} />
    </div>
  );
}

/**
 * Open times, in order: weekly slots for today and the next two weeks (skipping days off),
 * plus one-off dated times up to 60 days ahead. Lagos time throughout. A time stays
 * bookable until 5 minutes before it starts, when the session chat opens.
 */
function useSlots(t: Therapist | null) {
  return useMemo(() => {
    if (!t) return [];
    const at = (d: string, hm: string) => new Date(`${d}T${hm}:00+01:00`).toISOString();
    const open = (iso: string) => { const ms = Date.parse(iso); return ms > Date.now() + 5 * 60e3 && ms <= Date.now() + 60 * 864e5; };
    const off = new Set(t.days_off || []);
    const out = new Set<string>();
    for (let i = 0; i <= 14; i++) {
      const d = new Date(Date.now() + 3600e3 + i * 864e5).toISOString().slice(0, 10);
      if (off.has(d)) continue;
      const dow = new Date(d + 'T12:00:00Z').getUTCDay() || 7;
      for (const s of t.slots.filter((x) => x.day === dow)) { const iso = at(d, s.start); if (open(iso)) out.add(iso); }
    }
    for (const s of t.dates || []) { const iso = at(s.date, s.start); if (open(iso)) out.add(iso); }
    return [...out].sort();
  }, [t]);
}

function BookSheet({ t, left, onClose, onBooked }: { t: Therapist | null; left: number; onClose: () => void; onBooked: () => void }) {
  const { toast, me } = useApp();
  const slots = useSlots(t);
  const [at, setAt] = useState('');
  const { busy, err, run } = useAction();
  useEffect(() => setAt(''), [t]);
  return (
    <Sheet open={!!t} onClose={onClose} label="Book a session">
      {t && <>
        <p className="h3">{t.name}</p>
        <p className="small">{t.credentials}</p>
        <p className="k" style={{ marginTop: 14 }}>50 minutes · pick a time (WAT)</p>
        <div className="chips" style={{ marginTop: 8, flexWrap: 'wrap', overflow: 'visible', margin: '8px 0 0', padding: 0 }}>
          {slots.map((s) => <button key={s} className="chip" aria-pressed={s === at} onClick={() => setAt(s)}>{weekday(s)} {dayMonth(s)} · {time(s)}</button>)}
        </div>
        {!slots.length && <p className="small" style={{ marginTop: 8 }}>No open times coming up yet. Check back soon.</p>}
        {t.id === me.id && <p className="small" style={{ marginTop: 8 }}>This is you. Members see your listing like this; you can’t book yourself.</p>}
        <button className="btn btn--fill btn--block" style={{ marginTop: 16 }} disabled={!at || busy || left < 50 || t.id === me.id} onClick={() => run(async () => { await db.insert('therapy_sessions', { therapist: t.id, starts_at: at, minutes: 50, status: 'booked', client: me.id }); toast('Booked. The chat opens 5 minutes before.'); onBooked(); })}>{!me.therapy_minutes ? 'Ask TSB to add therapy time' : left < 50 ? 'Not enough time left this month' : 'Book 50 minutes'}</button>
        {err && <p className="err">{err}</p>}
      </>}
    </Sheet>
  );
}

function Session({ s, t, back }: { s: TherapySession; t?: Therapist; back: () => void }) {
  const { me } = useApp();
  const { data, setData, reload } = useLoad(() => db.list<TherapyMessage>('therapy_messages', { eq: { session_id: s.id }, order: ['created_at', true] }), [s.id]);
  const [now, setNow] = useState(Date.now());
  const [text, setText] = useState('');
  const start = Date.parse(s.starts_at), end = start + s.minutes * 60000;
  const live = s.status === 'booked' && now >= start - 5 * 60000 && now <= end;
  useEffect(() => { const i = setInterval(() => { setNow(Date.now()); if (live) reload(); }, live ? 4000 : 30000); return () => clearInterval(i); }, [live, reload]);
  const send = async () => {
    const body = text.trim();
    if (!body) return;
    setText('');
    const m = await db.insert<TherapyMessage>('therapy_messages', { session_id: s.id, body, sender: me.id });
    setData([...(data || []), m]);
  };
  const left = Math.max(0, end - now);
  return (
    <div className="screen">
      <header className="bar"><button className="bar__btn" aria-label="Back" onClick={back}><Icon n="back" s={22} /></button><h1 className="bar__t">{t?.name || 'Session'}</h1><span /></header>
      <p className="k" style={{ textAlign: 'center' }}>{live ? (now < start ? `Starts in ${Math.ceil((start - now) / 60000)} min` : `${Math.floor(left / 60000)}:${String(Math.floor((left % 60000) / 1000)).padStart(2, '0')} left`) : now > end ? 'Session ended · archived, read only' : `${weekday(s.starts_at)} ${dayMonth(s.starts_at)} at ${time(s.starts_at)}`}</p>
      <div className="chat">{(data || []).map((m) => <p key={m.id} className={m.sender === me.id ? 'me' : ''}>{m.body}</p>)}</div>
      {live ? (
        <form style={{ display: 'flex', gap: 8, marginTop: 14 }} onSubmit={(e) => { e.preventDefault(); send(); }}>
          <input className="input" value={text} onChange={(e) => setText(e.target.value)} placeholder="Write a message" aria-label="Message" />
          <button className="btn btn--fill" aria-label="Send"><Icon n="send" s={18} /></button>
        </form>
      ) : <p className="tiny" style={{ marginTop: 14, textAlign: 'center' }}>{now > end ? 'The chat locked when the session ended.' : 'The chat opens 5 minutes before the session.'}</p>}
    </div>
  );
}

// ---------- J6 Money ----------
function Money() {
  const month = lagosToday().slice(0, 7);
  const today = Number(lagosToday().slice(8));
  const { data, setData } = useLoad(async () => {
    const [env, goals, bills] = await Promise.all([db.list<Envelope>('envelopes', { order: ['created_at', true] }), db.list<Goal>('goals'), db.list<Bill>('bills', { order: ['due_day', true] })]);
    return { env, goals, bills };
  });
  const [add, setAdd] = useState<'' | 'envelopes' | 'goals' | 'bills'>('');
  const [spend, setSpend] = useState<Envelope | Goal | null>(null);
  if (!data) return <><Bar title="Money" back="/me" /><Skeleton /></>;
  const spent = data.env.reduce((s, e) => s + e.spent, 0), budget = data.env.reduce((s, e) => s + e.budget, 0);
  const paid = async (b: Bill) => {
    const v = b.paid_month === month ? '' : month;
    setData({ ...data, bills: data.bills.map((x) => (x.id === b.id ? { ...x, paid_month: v } : x)) });
    await db.update('bills', { id: b.id }, { paid_month: v });
  };
  return (
    <div className="screen">
      <Bar title="Money" back="/me" />
      <div className="tile">
        <p className="k">This month</p>
        <p className="big" style={{ marginTop: 6, fontSize: 40 }}>{naira(spent)}</p>
        <p className="small">of {naira(budget)} planned</p>
        <div className={`meter${spent > budget ? ' meter--over' : ' meter--gold'}`}><i style={{ width: `${Math.min(100, budget ? (spent / budget) * 100 : 0)}%` }} /></div>
      </div>

      <section className="sec">
        <div className="sec__h"><span className="k">Envelopes</span><button className="u small" style={{ background: 'none', border: 0, color: 'inherit', cursor: 'pointer' }} onClick={() => setAdd('envelopes')}>Add</button></div>
        {data.env.map((e) => (
          <button key={e.id} className="money-row" style={{ all: 'unset', display: 'grid', gap: 6, padding: '12px 0', borderBottom: '1px solid var(--rule)', width: '100%', cursor: 'pointer' }} onClick={() => setSpend(e)}>
            <div style={{ display: 'flex', justifyContent: 'space-between', gap: 12, fontSize: 14 }}><b>{e.name}</b><span>{naira(e.spent)} of {naira(e.budget)}</span></div>
            <div className={`meter${e.spent > e.budget ? ' meter--over' : ''}`} style={{ marginTop: 0 }}><i style={{ width: `${Math.min(100, e.budget ? (e.spent / e.budget) * 100 : 0)}%` }} /></div>
            {e.spent > e.budget && <span className="tiny">Over by {naira(e.spent - e.budget)}</span>}
          </button>
        ))}
        {!data.env.length && <p className="small">Split your month into envelopes: transport, food, data.</p>}
      </section>

      <section className="sec">
        <div className="sec__h"><span className="k">Savings goal</span><button className="u small" style={{ background: 'none', border: 0, color: 'inherit', cursor: 'pointer' }} onClick={() => setAdd('goals')}>Add</button></div>
        {data.goals.map((g) => (
          <button key={g.id} style={{ all: 'unset', display: 'grid', gap: 6, padding: '12px 0', width: '100%', cursor: 'pointer' }} onClick={() => setSpend(g)}>
            <div style={{ display: 'flex', justifyContent: 'space-between', gap: 12, fontSize: 14 }}><b>{g.name}</b><span>{naira(g.saved)} of {naira(g.target)}</span></div>
            <div className="meter meter--gold" style={{ marginTop: 0 }}><i style={{ width: `${Math.min(100, (g.saved / g.target) * 100)}%` }} /></div>
          </button>
        ))}
      </section>

      <section className="sec">
        <div className="sec__h"><span className="k">Bills</span><button className="u small" style={{ background: 'none', border: 0, color: 'inherit', cursor: 'pointer' }} onClick={() => setAdd('bills')}>Add</button></div>
        <ul className="list">
          {data.bills.map((b) => (
            <li key={b.id} className={b.paid_month === month ? 'done' : ''}>
              <span className="list__main"><span className="list__t">{b.name} · {naira(b.amount)}</span><span className="list__s">{b.paid_month === month ? 'Paid this month' : b.due_day === today ? 'Due today' : b.due_day > today ? `Due on the ${b.due_day}${['th', 'st', 'nd', 'rd'][(b.due_day % 100 > 10 && b.due_day % 100 < 14) ? 0 : b.due_day % 10] || 'th'}` : 'Overdue'}</span></span>
              <button className="btn btn--sm" onClick={() => paid(b)}>{b.paid_month === month ? 'Undo' : 'Paid'}</button>
            </li>
          ))}
        </ul>
        <p className="tiny" style={{ marginTop: 6 }}>You’ll get a private reminder the day before and on the day.</p>
      </section>

      <AddMoney kind={add} onClose={() => setAdd('')} onAdd={(t, row) => setData({ ...data, [t === 'envelopes' ? 'env' : t]: [...(t === 'envelopes' ? data.env : t === 'goals' ? data.goals : data.bills), row] })} />
      <SpendSheet item={spend} onClose={() => setSpend(null)} onSave={async (n) => {
        const it = spend!;
        if ('budget' in it) { setData({ ...data, env: data.env.map((e) => (e.id === it.id ? { ...e, spent: e.spent + n } : e)) }); await db.update('envelopes', { id: it.id }, { spent: it.spent + n }); }
        else { setData({ ...data, goals: data.goals.map((g) => (g.id === it.id ? { ...g, saved: g.saved + n } : g)) }); await db.update('goals', { id: it.id }, { saved: it.saved + n }); }
        setSpend(null);
      }} />
    </div>
  );
}

function AddMoney({ kind, onClose, onAdd }: { kind: '' | 'envelopes' | 'goals' | 'bills'; onClose: () => void; onAdd: (t: 'envelopes' | 'goals' | 'bills', row: never) => void }) {
  const [name, setName] = useState('');
  const [amount, setAmount] = useState('');
  const [day, setDay] = useState('1');
  const save = async () => {
    const n = Math.round(Number(amount.replace(/[^\d.]/g, '')) || 0);
    if (!name.trim() || !kind) return;
    const row = kind === 'envelopes' ? { name, budget: n, spent: 0 } : kind === 'goals' ? { name, target: Math.max(1, n), saved: 0 } : { name, amount: n, due_day: Math.min(31, Math.max(1, Number(day) || 1)), paid_month: '' };
    onAdd(kind, (await db.insert(kind, row)) as never);
    setName(''); setAmount(''); onClose();
  };
  return (
    <Sheet open={!!kind} onClose={onClose} label="Add">
      <p className="h3">{kind === 'envelopes' ? 'New envelope' : kind === 'goals' ? 'New savings goal' : 'New bill'}</p>
      <Field label="Name"><input className="input" value={name} onChange={(e) => setName(e.target.value)} autoFocus /></Field>
      <Field label={kind === 'envelopes' ? 'Monthly budget (₦)' : kind === 'goals' ? 'Target (₦)' : 'Amount (₦)'}><input className="input" inputMode="numeric" value={amount} onChange={(e) => setAmount(e.target.value)} /></Field>
      {kind === 'bills' && <Field label="Due on day of the month"><input className="input" inputMode="numeric" value={day} onChange={(e) => setDay(e.target.value)} /></Field>}
      <button className="btn btn--fill btn--block" style={{ marginTop: 16 }} onClick={save}>Add</button>
    </Sheet>
  );
}

function SpendSheet({ item, onClose, onSave }: { item: Envelope | Goal | null; onClose: () => void; onSave: (n: number) => void }) {
  const [v, setV] = useState('');
  const isEnv = !!item && 'budget' in item;
  return (
    <Sheet open={!!item} onClose={onClose} label={isEnv ? 'Add spending' : 'Add savings'}>
      {item && <>
        <p className="h3">{item.name}</p>
        <Field label={isEnv ? 'You spent (₦)' : 'You saved (₦)'}><input className="input" inputMode="numeric" value={v} onChange={(e) => setV(e.target.value)} autoFocus /></Field>
        <button className="btn btn--fill btn--block" style={{ marginTop: 16 }} onClick={() => { const n = Math.round(Number(v.replace(/[^\d.]/g, '')) || 0); if (n) onSave(n); setV(''); }}>Add</button>
        <p className="tiny" style={{ marginTop: 10 }}>Money is a planner. TSB doesn’t connect to your bank.</p>
      </>}
    </Sheet>
  );
}

