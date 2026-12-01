import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import { useNavigate } from 'react-router-dom';
import { reducedMotion } from '../lib/platform';
import type { Profile, Tier } from '../lib/types';
import coinUrl from '../assets/coin.svg';
import coinSmUrl from '../assets/coin-sm.svg';

// ---------- Icons (stroke, 24 grid) ----------
const P: Record<string, string> = {
  back: 'M15 5l-7 7 7 7', close: 'M6 6l12 12M18 6L6 18', chev: 'M9 5l7 7-7 7', plus: 'M12 5v14M5 12h14',
  check: 'M5 12.5l4.5 4.5L19 7.5', search: 'M11 4a7 7 0 1 0 0 14 7 7 0 0 0 0-14zM20 20l-4-4',
  home: 'M4 11l8-7 8 7v9h-5v-6H9v6H4z', people: 'M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM2 21c.7-4 3.5-6 7-6s6.3 2 7 6M16 3.5a4 4 0 0 1 0 7.5M18 15c2 .7 3.4 2.5 4 6',
  card: 'M3 6h18v12H3zM3 10h18', compass: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM15.5 8.5l-2 5-5 2 2-5z',
  user: 'M12 12a4.5 4.5 0 1 0 0-9 4.5 4.5 0 0 0 0 9zM4 21c1.5-4 4.5-6 8-6s6.5 2 8 6',
  bell: 'M6 16V11a6 6 0 0 1 12 0v5l1.5 2h-15zM10 20.5a2 2 0 0 0 4 0',
  mail: 'M3 5h18v14H3zM3.5 6l8.5 7 8.5-7', cal: 'M3.5 5h17v15h-17zM3.5 10h17M8 3v4M16 3v4',
  phone: 'M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2z',
  wa: 'M4 20l1.3-4A8 8 0 1 1 8 18.8z', edit: 'M4 20h4L19 9l-4-4L4 16zM13 7l4 4',
  scan: 'M4 8V4h4M16 4h4v4M20 16v4h-4M8 20H4v-4M4 12h16', chart: 'M5 20V10M12 20V4M19 20v-7',
  box: 'M3 7l9-4 9 4v10l-9 4-9-4zM3 7l9 4 9-4M12 11v10', up: 'M12 19V5M5 12l7-7 7 7',
  pin: 'M12 21s-7-6.2-7-11a7 7 0 0 1 14 0c0 4.8-7 11-7 11zM12 12.5a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5z',
  lock: 'M5 10.5h14v10H5zM8 10.5V8a4 4 0 0 1 8 0v2.5', link: 'M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1',
  share: 'M12 15V3M7 8l5-5 5 5M5 13v7h14v-7', flag: 'M5 21V4h11l-2 4 2 4H5', bookmark: 'M6 3h12v18l-6-4-6 4z',
  send: 'M21 3L10 14M21 3l-7 18-4-7-7-4z', video: 'M3 6h12v12H3zM15 10l6-3v10l-6-3z', star: 'M12 3l2.7 5.6 6.3.9-4.5 4.4 1 6.1L12 17l-5.5 3 1-6.1L3 9.5l6.3-.9z',
  gear: 'M12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6zM19 12l2-1.5-2-3.5-2.4.6a7 7 0 0 0-1.7-1L14.5 4h-5l-.4 2.6a7 7 0 0 0-1.7 1L5 7 3 10.5 5 12l-2 1.5L5 17l2.4-.6a7 7 0 0 0 1.7 1l.4 2.6h5l.4-2.6a7 7 0 0 0 1.7-1L19 17l2-3.5z',
  globe: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM3 12h18M12 3c2.5 2.5 3.5 5.5 3.5 9s-1 6.5-3.5 9c-2.5-2.5-3.5-5.5-3.5-9s1-6.5 3.5-9z',
  reply: 'M10 8L4 13l6 5M4 13h11a5 5 0 0 1 5 5v1', more: 'M5 12h.01M12 12h.01M19 12h.01', download: 'M12 4v11M7 10.5l5 5 5-5M5 20h14',
  clock: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM12 7v5l3 2', heart: 'M12 20s-7-4.5-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.5-7 10-7 10z',
  wallet: 'M3 7h16v12H3zM3 7l12-3v3M15 13h2', briefcase: 'M3 8h18v11H3zM9 8V5h6v3', mic: 'M12 3a3 3 0 0 0-3 3v6a3 3 0 0 0 6 0V6a3 3 0 0 0-3-3zM6 11a6 6 0 0 0 12 0M12 17v4', pause: 'M8 5v14M16 5v14', book: 'M4 5a2 2 0 0 1 2-2h13v16H6a2 2 0 0 0-2 2zM4 19V5',
  swap: 'M7 7h13l-4-4M17 17H4l4 4', play: 'M7 4l13 8-13 8z', out: 'M15 4h5v16h-5M10 8l-4 4 4 4M6 12h11',
};
export function Icon({ n, s = 20, w = 1.7 }: { n: keyof typeof P | string; s?: number; w?: number }) {
  return (
    <svg className="icon" width={s} height={s} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={w} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d={P[n] || ''} />
    </svg>
  );
}

/** The TSB gold coin. One cached SVG; sizes of 24px and under use a simpler drawing so the mark stays readable. */
export function GoldCoin({ s = 16, className = '' }: { s?: number; className?: string }) {
  return <img className={`coin ${className}`} src={s <= 24 ? coinSmUrl : coinUrl} width={s} height={Math.round(s * 1.044)} alt="" aria-hidden="true" decoding="async" draggable={false} />;
}

/** A small pile of coins for bigger amounts (1 to 4 coins). */
export function CoinStack({ n, s = 30 }: { n: number; s?: number }) {
  const k = Math.max(1, Math.min(4, n));
  return (
    <span className="coinstack" style={{ width: s + (k - 1) * s * 0.22, height: s * 1.044 + (k - 1) * s * 0.12 }} aria-hidden="true">
      {Array.from({ length: k }, (_, i) => <span key={i} style={{ left: i * s * 0.22, bottom: i * s * 0.12 }}><GoldCoin s={s} /></span>)}
    </span>
  );
}

// ---------- App context ----------
type Ctx = { me: Profile; tier: Tier; refreshMe: () => Promise<void>; toast: (s: string) => void; unread: number; setUnread: (n: number) => void };
export const AppCtx = createContext<Ctx>(null as unknown as Ctx);
export const useApp = () => useContext(AppCtx);

export function useToast() {
  const [msg, setMsg] = useState('');
  const t = useRef<number | undefined>(undefined);
  const show = useCallback((s: string) => {
    setMsg(s);
    clearTimeout(t.current);
    t.current = window.setTimeout(() => setMsg(''), 3200);
  }, []);
  return { msg, show };
}

/** Load something once when the screen opens, with a reload function. */
export function useLoad<T>(fn: () => Promise<T>, deps: unknown[] = []) {
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState('');
  const load = useCallback(async () => {
    try { setError(''); setData(await fn()); } catch (e) { setError((e as Error).message); }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);
  useEffect(() => { load(); }, [load]);
  return { data, error, reload: load, setData };
}

// ---------- Pieces ----------
export function Bar({ title, back = true, right }: { title?: string; back?: boolean | string; right?: ReactNode }) {
  const nav = useNavigate();
  return (
    <header className="bar">
      {back ? (
        <button className="bar__btn" aria-label="Back" onClick={() => (typeof back === 'string' ? nav(back) : history.length > 1 ? nav(-1) : nav('/'))}>
          <Icon n="back" s={22} />
        </button>
      ) : <span />}
      <h1 className="bar__t">{title}</h1>
      {right || <span />}
    </header>
  );
}

export function Sheet({ open, onClose, children, label }: { open: boolean; onClose: () => void; children: ReactNode; label: string }) {
  useEffect(() => {
    if (!open) return;
    const k = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    addEventListener('keydown', k);
    return () => removeEventListener('keydown', k);
  }, [open, onClose]);
  if (!open) return null;
  return (
    <div className="scrim" onClick={onClose}>
      <div className="sheet" role="dialog" aria-modal="true" aria-label={label} onClick={(e) => e.stopPropagation()}>{children}</div>
    </div>
  );
}

export function Switch({ on, onChange, label }: { on: boolean; onChange: (v: boolean) => void; label: string }) {
  return <button type="button" className="switch" role="switch" aria-checked={on} aria-label={label} onClick={() => onChange(!on)} />;
}

export function Check({ on, onChange, label }: { on: boolean; onChange: (v: boolean) => void; label: string }) {
  return <button type="button" className="check" role="checkbox" aria-checked={on} aria-label={label} onClick={() => onChange(!on)}>{on && <Icon n="check" s={14} w={2.4} />}</button>;
}

/** Numbers count up once when the screen opens (1000 ms, ease-out). */
export function CountUp({ to }: { to: number }) {
  const [v, setV] = useState(reducedMotion() ? to : 0);
  useEffect(() => {
    if (reducedMotion()) return setV(to);
    let raf = 0; const t0 = performance.now();
    const step = (t: number) => {
      const p = Math.min(1, (t - t0) / 1000);
      setV(Math.round(to * (1 - Math.pow(1 - p, 3))));
      if (p < 1) raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [to]);
  return <>{v.toLocaleString('en-NG')}</>;
}

export function Seg<T extends string>({ value, options, onChange }: { value: T; options: [T, string][]; onChange: (v: T) => void }) {
  return (
    <div className="seg" role="group">
      {options.map(([v, l]) => <button key={v} type="button" aria-pressed={v === value} onClick={() => onChange(v)}>{l}</button>)}
    </div>
  );
}

export function Field({ label, children, hint }: { label: string; children: ReactNode; hint?: ReactNode }) {
  return <label className="field"><span>{label}</span>{children}{hint && <p className="hint">{hint}</p>}</label>;
}

export function Empty({ title, children }: { title: string; children?: ReactNode }) {
  return <div className="empty"><p className="h3">{title}</p>{children}</div>;
}

export function Skeleton({ rows = 4 }: { rows?: number }) {
  return (
    <div className="stack" style={{ ['--s' as string]: '10px', marginTop: 16 }} aria-busy="true" aria-label="Loading">
      <div className="sk" style={{ height: 120 }} />
      {Array.from({ length: rows }, (_, i) => <div key={i} className="sk" style={{ height: 56 }} />)}
    </div>
  );
}

export function ErrorNote({ error, retry }: { error: string; retry?: () => void }) {
  if (!error) return null;
  return <div className="tile" style={{ marginTop: 16 }}><p>{navigator.onLine ? error : 'You’re offline. What you saw last is still here; changes will need a connection.'}</p>{retry && <button className="btn btn--sm" style={{ marginTop: 12 }} onClick={retry}>Try again</button>}</div>;
}

/** Busy state for a button press, with the error shown under it. */
export function useAction() {
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const run = useCallback(async (fn: () => Promise<unknown>) => {
    setBusy(true); setErr('');
    try { return await fn(); } catch (e) { setErr((e as Error).message); } finally { setBusy(false); }
  }, []);
  return { busy, err, run, setErr };
}
