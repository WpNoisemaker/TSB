// B2 Planner (week strip, priorities, repeating tasks, private reminders) and B3 Focus session.
import { useEffect, useMemo, useState } from 'react';
import { db } from '../lib/data';
import type { Task } from '../lib/types';
import { lagosToday } from '../lib/format';
import { Bar, Check, Field, Icon, Seg, Sheet, Skeleton, Switch, useApp, useLoad } from '../ui/kit';
import { useLocation } from 'react-router-dom';

export default function Plan() {
  return useLocation().pathname.startsWith('/focus') ? <Focus /> : <Planner />;
}

const addDays = (iso: string, n: number) => new Date(Date.parse(iso + 'T12:00:00Z') + n * 864e5).toISOString().slice(0, 10);
const dow = (iso: string) => new Date(iso + 'T12:00:00Z').getUTCDay();
/** Does a task show on this day? One-off on its date; repeating from its date on. */
export const onDay = (t: Task, d: string) =>
  t.due === d || (!!t.repeat && d > t.due && (t.repeat === 'daily' || (t.repeat === 'weekdays' && dow(d) % 6 !== 0) || (t.repeat === 'weekly' && dow(d) === dow(t.due))));
/** The next date a repeating task is due after it's done. */
const nextDue = (t: Task, from: string) => { let d = addDays(from, 1); while (!onDay({ ...t, due: from }, d)) d = addDays(d, 1); return d; };

function Planner() {
  const { toast } = useApp();
  const today = lagosToday();
  const [day, setDay] = useState(today);
  const { data, setData } = useLoad(() => db.list<Task>('tasks', { order: ['at', true], limit: 500 }));
  const [sheet, setSheet] = useState(false);
  const week = Array.from({ length: 7 }, (_, i) => addDays(today, i));
  const list = useMemo(() => (data || []).filter((t) => onDay(t, day)), [data, day]);
  if (!data) return <><Bar title="Planner" /><Skeleton /></>;

  const toggle = async (t: Task) => {
    if (t.repeat && !t.done) {
      const due = nextDue(t, day);
      setData(data.map((x) => (x.id === t.id ? { ...x, due } : x)));
      await db.update('tasks', { id: t.id }, { due });
      return toast('Done. It’s back on ' + new Intl.DateTimeFormat('en-GB', { weekday: 'long' }).format(new Date(due + 'T12:00:00Z')) + '.');
    }
    setData(data.map((x) => (x.id === t.id ? { ...x, done: !x.done } : x)));
    await db.update('tasks', { id: t.id }, { done: !t.done });
  };
  const remove = async (t: Task) => { setData(data.filter((x) => x.id !== t.id)); await db.remove('tasks', { id: t.id }); };

  return (
    <div className="screen">
      <Bar title="Planner" right={<button className="bar__btn" aria-label="Add" onClick={() => setSheet(true)}><Icon n="plus" s={22} /></button>} />
      <div className="week" role="group" aria-label="This week">
        {week.map((d) => {
          const n = data.filter((t) => onDay(t, d) && !t.done).length;
          return (
            <button key={d} aria-pressed={d === day} onClick={() => setDay(d)}>
              <span>{new Intl.DateTimeFormat('en-GB', { weekday: 'short' }).format(new Date(d + 'T12:00:00Z'))}</span>
              <b>{Number(d.slice(8))}</b>
              <i aria-label={`${n} to do`}>{n ? '•'.repeat(Math.min(n, 3)) : ''}</i>
            </button>
          );
        })}
      </div>
      <ul className="list" style={{ marginTop: 16 }}>
        {list.map((t) => (
          <li key={t.id} className={t.done ? 'done' : ''}>
            <Check on={t.done} onChange={() => toggle(t)} label={t.title} />
            <span className="list__main">
              <span className="list__t" style={{ fontWeight: 500 }}>{t.private && <Icon n="lock" s={13} />} {t.title}</span>
              {(t.repeat || t.private) && <span className="list__s">{[t.repeat && { daily: 'Every day', weekdays: 'Weekdays', weekly: 'Every week' }[t.repeat], t.private && 'Private: reminders won’t say what it is'].filter(Boolean).join(' · ')}</span>}
            </span>
            {t.at && <span className="list__end">{t.at.slice(0, 5)}</span>}
            <button className="iconbtn" aria-label={`Delete ${t.title}`} onClick={() => remove(t)}><Icon n="close" s={16} /></button>
          </li>
        ))}
        {!list.length && <li><span className="list__main small">Nothing planned. Tap + to add something.</span></li>}
      </ul>
      <p className="tiny" style={{ marginTop: 12 }}>Reminders come up while the app is open, at the time you set. Snooze is 10 or 15 minutes, never longer.</p>
      <AddTask open={sheet} day={day} onClose={() => setSheet(false)} onAdd={(t) => setData([...data, t])} />
    </div>
  );
}

function AddTask({ open, day, onClose, onAdd }: { open: boolean; day: string; onClose: () => void; onAdd: (t: Task) => void }) {
  const [f, setF] = useState({ title: '', at: '', repeat: '' as Task['repeat'], private: false });
  const save = async () => {
    if (!f.title.trim()) return;
    const t = await db.insert<Task>('tasks', { title: f.title.trim(), due: day, at: f.at || null, repeat: f.repeat, private: f.private, done: false, remind_at: null });
    onAdd(t); setF({ title: '', at: '', repeat: '', private: false }); onClose();
  };
  return (
    <Sheet open={open} onClose={onClose} label="Add to your plan">
      <p className="h3">Add to {day === lagosToday() ? 'today' : new Intl.DateTimeFormat('en-GB', { weekday: 'long', day: 'numeric', month: 'short' }).format(new Date(day + 'T12:00:00Z'))}</p>
      <Field label="What"><input className="input" autoFocus value={f.title} onChange={(e) => setF({ ...f, title: e.target.value })} /></Field>
      <Field label="Remind me at (optional)"><input className="input" type="time" value={f.at} onChange={(e) => setF({ ...f, at: e.target.value })} /></Field>
      <Field label="Repeat"><Seg value={f.repeat || 'none'} onChange={(v) => setF({ ...f, repeat: v === 'none' ? '' : v })} options={[['none', 'Once'], ['daily', 'Daily'], ['weekdays', 'Weekdays'], ['weekly', 'Weekly']]} /></Field>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: 16, gap: 12 }}>
        <span><b>Private</b><span className="small" style={{ display: 'block' }}>Notifications say “You have a reminder”, nothing more.</span></span>
        <Switch on={f.private} onChange={(v) => setF({ ...f, private: v })} label="Private" />
      </div>
      <button className="btn btn--fill btn--block" style={{ marginTop: 20 }} disabled={!f.title.trim()} onClick={save}>Add</button>
    </Sheet>
  );
}

// ---------- Focus session: a countdown to the next screen break ----------
const KEY = 'tsb-focus';
const load = (): number => { try { return Number(localStorage.getItem(KEY)) || 0; } catch { return 0; } };
const keep = (end: number) => { try { if (end) localStorage.setItem(KEY, String(end)); else localStorage.removeItem(KEY); } catch { /* private mode */ } };

function Focus() {
  const [end, setEnd] = useState(load);
  const [now, setNow] = useState(Date.now());
  useEffect(() => { const t = setInterval(() => setNow(Date.now()), 1000); return () => clearInterval(t); }, []);
  const start = (min: number) => { const e = Date.now() + min * 60000; keep(e); setEnd(e); };
  const stop = () => { keep(0); setEnd(0); };
  const left = Math.max(0, end - now);
  const mm = Math.floor(left / 60000), ss = Math.floor((left % 60000) / 1000);
  return (
    <div className="screen">
      <Bar title="Focus" />
      {!end ? (
        <>
          <p className="h2" style={{ marginTop: 12 }}>How long until your next screen break?</p>
          <div className="stack" style={{ ['--s' as string]: '10px', marginTop: 20 }}>
            {[60, 90, 120].map((m) => <button key={m} className="btn btn--block" onClick={() => start(m)}>{m} minutes</button>)}
          </div>
          <p className="tiny" style={{ marginTop: 16 }}>When time’s up you can snooze for 10 or 15 minutes, never longer.</p>
        </>
      ) : left > 0 ? (
        <div className="tile tile--dark bk" style={{ marginTop: 12, textAlign: 'center', padding: '40px 16px' }}>
          <p className="k">Screen break in</p>
          <p className="big" style={{ marginTop: 12, fontVariantNumeric: 'tabular-nums' }} aria-live="off">{Math.floor(mm / 60) ? `${Math.floor(mm / 60)}:${String(mm % 60).padStart(2, '0')}` : mm}:{String(ss).padStart(2, '0')}</p>
          <button className="btn btn--sm" style={{ marginTop: 24, borderColor: 'rgba(255,255,255,.4)', color: '#fff' }} onClick={stop}>End session</button>
        </div>
      ) : (
        <div className="tile" style={{ marginTop: 12 }}>
          <p className="h2">Time for a screen break.</p>
          <p className="small" style={{ marginTop: 6 }}>Stand up, look out of a window, drink some water.</p>
          <div className="btns btns--2" style={{ marginTop: 16 }}>
            <button className="btn" onClick={() => start(10)}>Snooze 10 min</button>
            <button className="btn" onClick={() => start(15)}>Snooze 15 min</button>
          </div>
          <button className="btn btn--fill btn--block" style={{ marginTop: 10 }} onClick={stop}>Take the break</button>
        </div>
      )}
    </div>
  );
}
