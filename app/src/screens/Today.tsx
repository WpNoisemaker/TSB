// B1 Today: card activity for the last 7 days, the next meeting, follow-ups due, and today's list.
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { db } from '../lib/data';
import type { Booking, Coin, Contact, Mood, PageEvent, Task } from '../lib/types';
import { greeting, firstName, longDate, lagosToday, weekday, time, initials, plural, onDay } from '../lib/format';
import { Check, CountUp, GoldCoin, ErrorNote, Icon, Skeleton, useApp, useLoad } from '../ui/kit';

export default function Today() {
  const { me, unread } = useApp();
  const since = new Date(Date.now() - 7 * 864e5).toISOString();
  const { data, error, reload, setData } = useLoad(async () => {
    const [events, bookings, contacts, tasks, coins, moods] = await Promise.all([
      db.list<PageEvent>('page_events', { gte: ['created_at', since], limit: 2000 }),
      db.list<Booking>('bookings', { gte: ['starts_at', new Date().toISOString()], order: ['starts_at', true], limit: 3 }),
      db.list<Contact>('contacts', { order: ['created_at', false], limit: 300 }),
      db.list<Task>('tasks', { order: ['at', true], limit: 500 }),
      db.list<Coin>('coins', { limit: 2000 }),
      db.list<Mood>('moods', { eq: { day: lagosToday() } }),
    ]);
    return { events, bookings, contacts, tasks: tasks.filter((t) => onDay(t, lagosToday())), coins, mood: moods[0]?.score ?? 0 };
  });
  const [adding, setAdding] = useState('');

  if (!data) return <>{error ? <ErrorNote error={error} retry={reload} /> : <Skeleton />}</>;
  const count = (t: string) => data.events.filter((e) => e.type === t).length;
  const days = Array.from({ length: 7 }, (_, i) => {
    const d = new Date(Date.now() - (6 - i) * 864e5).toISOString().slice(0, 10);
    return { d, n: data.events.filter((e) => e.type === 'page_view' && e.created_at.slice(0, 10) === d).length };
  });
  const max = Math.max(1, ...days.map((d) => d.n));
  const best = days.reduce((a, b) => (b.n > a.n ? b : a), days[0]);
  const today = lagosToday();
  const due = data.contacts.filter((c) => c.follow_up && c.follow_up <= today);
  const next = data.bookings[0];
  const balance = data.coins.reduce((s, c) => s + c.amount, 0);

  const toggle = async (t: Task) => {
    setData({ ...data, tasks: data.tasks.map((x) => (x.id === t.id ? { ...x, done: !x.done } : x)) });
    await db.update('tasks', { id: t.id }, { done: !t.done });
  };
  const add = async () => {
    const title = adding.trim();
    if (!title) return;
    setAdding('');
    const t = await db.insert<Task>('tasks', { title, due: today, done: false, repeat: '', private: false, remind_at: null });
    setData({ ...data, tasks: [...data.tasks, t] });
  };

  return (
    <div className="screen">
      <div className="top">
        <span className="logo">TSB<i /></span>
        <div className="top__r">
          <Link to="/me" className="coins" aria-label={`${balance} coins`}><GoldCoin s={18} />{balance.toLocaleString('en-NG')}</Link>
          <Link to="/notifications" className="iconbtn" aria-label={`Notifications${unread ? `, ${unread} new` : ''}`}><Icon n="bell" s={18} />{unread > 0 && <span className="dot" />}</Link>
        </div>
      </div>

      <p className="k" style={{ marginTop: 8 }}>{longDate()}</p>
      <h1 className="h1" style={{ marginTop: 4 }}>{greeting()}, {firstName(me.name)}.</h1>

      <Link to="/card/insights" className="tile tile--dark bk" style={{ display: 'block', marginTop: 18 }}>
        <p className="k">Your card · last 7 days</p>
        <div className="stats" style={{ marginTop: 14 }}>
          <div className="stat"><b><CountUp to={count('page_view')} /></b><span>Page visits</span></div>
          <div className="stat"><b><CountUp to={count('save_clicked')} /></b><span>Saved you</span></div>
          <div className="stat"><b><CountUp to={count('email_sent')} /></b><span>Emails</span></div>
        </div>
        <div className="bars" aria-hidden="true">{days.map((d, i) => <i key={d.d} className={d === best && d.n ? 'hi' : ''} style={{ height: `${(d.n / max) * 100}%`, animationDelay: `${i * 50}ms` }} />)}</div>
        <div className="bars__d" aria-hidden="true">{days.map((d) => <span key={d.d}>{weekday(d.d + 'T12:00:00Z')[0]}</span>)}</div>
      </Link>

      {next ? (
        <Link to="/meetings" className="tile" style={{ display: 'flex', gap: 12, alignItems: 'center', marginTop: 8 }}>
          <span className="av av--time">{weekday(next.starts_at)}<b>{time(next.starts_at)}</b></span>
          <span className="list__main"><span className="list__t">{next.guest_name} · {next.minutes} min</span><span className="list__s">{next.platform === 'zoom' ? 'Zoom' : 'Google Meet'} · booked from your page</span></span>
          <Icon n="chev" s={18} />
        </Link>
      ) : (
        <p className="tile small" style={{ marginTop: 8 }}>No meetings booked yet. People can book you from your page.</p>
      )}

      <section className="sec">
        <div className="sec__h"><span className="k">Follow up today</span><span className="k">{due.length}</span></div>
        {due.length ? (
          <div className="list">
            {due.slice(0, 5).map((c) => (
              <Link key={c.id} to={`/network/${c.id}`}>
                <span className="av">{initials(c.name)}</span>
                <span className="list__main"><span className="list__t">{c.name}</span><span className="list__s">{[c.how_met.place && `Met at ${c.how_met.place}`, c.follow_reason].filter(Boolean).join(' · ') || c.role}</span></span>
                <Icon n="chev" s={18} />
              </Link>
            ))}
          </div>
        ) : <p className="small" style={{ padding: '14px 0' }}>Nobody to follow up today.</p>}
      </section>

      <section className="sec">
        <div className="sec__h"><span className="k">How are you today?</span><span className="k"><Icon n="lock" s={12} /> Only you</span></div>
        <div className="moods" role="group" aria-label="Mood">
          {['Low', 'Meh', 'Okay', 'Good', 'Great'].map((l, i) => (
            <button key={l} aria-pressed={data.mood === i + 1} onClick={async () => { setData({ ...data, mood: i + 1 }); await db.upsert('moods', { day: today, score: i + 1 }); }}><span>{i + 1}</span>{l}</button>
          ))}
        </div>
      </section>

      <div className="btns btns--2" style={{ marginTop: 16 }}>
        <Link to="/planner" className="btn btn--sm"><Icon n="cal" s={16} />Planner</Link>
        <Link to="/focus" className="btn btn--sm"><Icon n="clock" s={16} />Focus session</Link>
      </div>

      <section className="sec">
        <div className="sec__h"><span className="k">Today’s list</span><span className="k">{plural(data.tasks.filter((t) => t.done).length, 'done', 'done')} of {data.tasks.length}</span></div>
        <ul className="list">
          {data.tasks.map((t) => (
            <li key={t.id} className={t.done ? 'done' : ''}>
              <Check on={t.done} onChange={() => toggle(t)} label={t.title} />
              <span className="list__main"><span className="list__t" style={{ fontWeight: 500 }}>{t.private && <Icon n="lock" s={13} />} {t.title}</span></span>
              {t.at && <span className="list__end">{t.at.slice(0, 5)}</span>}
            </li>
          ))}
          <li>
            <Icon n="plus" s={20} />
            <form className="list__main" onSubmit={(e) => { e.preventDefault(); add(); }}>
              <input className="input" style={{ border: 0, background: 'none', padding: 0, minHeight: 36 }} placeholder="Add something for today" aria-label="Add a task" value={adding} onChange={(e) => setAdding(e.target.value)} />
            </form>
          </li>
        </ul>
      </section>
    </div>
  );
}
