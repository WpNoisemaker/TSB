// Premium business line: the number, call history, recordings, transcripts, voicemail, settings and Smart Analytics.
import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, matchPath, useLocation, useNavigate } from 'react-router-dom';
import { catalog, db, server, sb, DEMO } from '../lib/data';
import { ago, dayMonth, naira, time } from '../lib/format';
import { DAY_NAMES, hourRange, isOpen, linePaid, menuPrompt, phoneSettings, type PhoneStats } from '../lib/phone';
import type { Call, Coin, Contact, PhoneInsights, PhoneLine, PhoneMenuOption, PhonePlan, PhoneSettings } from '../lib/types';
import { Bar, Empty, ErrorNote, Field, GoldCoin, Icon, Seg, Skeleton, Switch, useAction, useApp, useLoad } from '../ui/kit';

export default function Phone() {
  const { pathname } = useLocation();
  const m = (p: string) => matchPath(p, pathname);
  const { me } = useApp();
  if (me.tier !== 'premium') return <Upsell />;
  const call = m('/me/phone/calls/:id');
  if (call) return <CallDetail id={call.params.id!} />;
  if (m('/me/phone/calls')) return <Calls />;
  if (m('/me/phone/settings')) return <Settings />;
  if (m('/me/phone/insights')) return <Insights />;
  return <Home />;
}

/** Shows a +234 number the way people say it: 0803 123 4567, or 0201 330 8812 for a landline. */
export const local = (n: string) => {
  const d = n.replace(/^\+234/, '0');
  return d.length === 11 ? `${d.slice(0, 4)} ${d.slice(4, 7)} ${d.slice(7)}` : n;
};
const mmss = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
const STATUS: Record<Call['status'], string> = { live: 'On the line now', answered: 'Answered', missed: 'Missed', voicemail: 'Voicemail', closed: 'After hours' };

function useLine() {
  const r = useLoad(async () => ({ line: (await db.list<PhoneLine>('phone_lines', { limit: 1 }))[0] ?? null }));
  return { data: r.data?.line, loaded: !!r.data, error: r.error, reload: r.reload };
}
function useNames() {
  const { data } = useLoad(() => db.list<Contact>('contacts', { limit: 2000 }));
  return useMemo(() => {
    const out: Record<string, string> = {};
    for (const c of data || []) if (c.phone) out['+234' + c.phone.replace(/\D/g, '').replace(/^234/, '').replace(/^0/, '')] = c.name;
    return out;
  }, [data]);
}

function Upsell() {
  const { data: cat } = useLoad(() => catalog());
  const price = cat?.phone?.price, free = cat?.phone?.trial_days ?? 30;
  return (
    <div className="screen">
      <Bar title="Business line" />
      <div className="tile">
        <p className="k k--gold">TSB Premium</p>
        <h2 className="h2" style={{ marginTop: 8 }}>Your own business phone number</h2>
        <ul className="list" style={{ marginTop: 12 }}>
          {['A professional greeting for every caller', 'Call queue with hold music, business hours and forwarding', 'Recordings kept 90 days, with transcripts', 'A caller menu: “Press 1 for sales”', 'Voicemail sent to the app', 'Smart Analytics: who to call back and when you’re busiest'].map((t) => <li key={t}><Icon n="check" s={16} /><span className="list__main">{t}</span></li>)}
        </ul>
        <p className="small" style={{ marginTop: 12 }}>Free for {free} days, then {price ? `${naira(price)} a month` : 'a monthly fee'}, paid with TSB coins.</p>
        <Link to="/card/orders" className="btn btn--fill btn--block" style={{ marginTop: 16 }}>Upgrade to Premium</Link>
      </div>
    </div>
  );
}

function Home() {
  const { toast } = useApp();
  const { data: line, loaded, error, reload } = useLine();
  const { data: calls } = useLoad(() => db.list<Call>('calls', { order: ['started_at', false], limit: 200 }));
  useEffect(() => { if (!DEMO) server('phone', { a: 'process' }).catch(() => {}); }, []);
  if (!loaded && !error) return <div className="screen"><Bar title="Business line" /><Skeleton /></div>;
  if (error) return <div className="screen"><Bar title="Business line" /><ErrorNote error={error} retry={reload} /></div>;
  if (!line) {
    return (
      <div className="screen">
        <Bar title="Business line" />
        <Empty title="Your number is on its way">
          <p className="small">TSB assigns a Nigerian business number to every Premium member. You’ll get a notification as soon as yours is ready.</p>
        </Empty>
      </div>
    );
  }
  const s = phoneSettings(line.settings);
  const open = isOpen(s);
  const holding = (calls || []).filter((c) => c.status === 'live' && c.route === 'queue').length;
  const unseen = (calls || []).filter((c) => !c.read_at && c.direction === 'in' && c.status !== 'answered' && c.status !== 'live').length;
  const copy = async () => { try { await navigator.clipboard.writeText(local(line.number)); toast('Number copied.'); } catch { /* not allowed */ } };
  return (
    <div className="screen">
      <Bar title="Business line" />
      <div className="tile">
        <p className="k">Your business number</p>
        <button className="big" style={{ marginTop: 6, display: 'block', textAlign: 'left', background: 'none', border: 0, padding: 0, color: 'inherit' }} onClick={copy} aria-label="Copy number">{local(line.number)}</button>
        <p className="small" style={{ marginTop: 6 }}>
          <span className={`tag${open ? ' tag--gold' : ''}`}>{open ? 'Open now' : 'Closed now'}</span>{' '}
          {s.forward.length ? `Rings ${s.forward.map(local).join(s.ring === 'order' ? ', then ' : ' and ')}` : 'No forwarding number yet, so callers go to voicemail'}
        </p>
        {!linePaid(line) && <p className="err" style={{ marginTop: 10 }}>{line.suspended ? 'Your line is paused by the TSB team, so callers can’t get through. Please contact support.' : 'Your line isn’t taking calls. Renew it below and it works again straight away.'}</p>}
        {holding > 0 && <p className="err" style={{ marginTop: 10 }}>{holding} {holding === 1 ? 'caller is' : 'callers are'} on hold. Call your business number from your phone to pick up.</p>}
      </div>
      <nav className="list" style={{ marginTop: 16 }}>
        <Link to="/me/phone/calls"><Icon n="phone" /><span className="list__main"><span className="list__t">Calls and voicemail</span><span className="list__s">{unseen ? `${unseen} missed or new voicemail` : 'History, recordings and transcripts'}</span></span><Icon n="chev" s={18} /></Link>
        <Link to="/me/phone/insights"><Icon n="chart" /><span className="list__main"><span className="list__t">Smart Analytics</span><span className="list__s">Who to call back, busiest hours, what callers ask for</span></span><Icon n="chev" s={18} /></Link>
        <Link to="/me/phone/settings"><Icon n="gear" /><span className="list__main"><span className="list__t">Greeting, menu, hours and forwarding</span><span className="list__s">{`${s.hours.days.map((d) => DAY_NAMES[d].slice(0, 3)).join(' ')} · ${s.hours.start}–${s.hours.end}${s.menu.on ? ` · menu of ${s.menu.options.length}` : ''}${s.record ? ' · recording on' : ''}`}</span></span><Icon n="chev" s={18} /></Link>
      </nav>
      <Plan line={line} onPaid={reload} />
      <p className="tiny" style={{ marginTop: 16 }}>Put this number on your page, receipts and WhatsApp profile. Calls are recorded only while recording is on, and callers hear that first.</p>
    </div>
  );
}

function Calls() {
  const [tab, setTab] = useState<'all' | 'missed' | 'voicemail'>('all');
  const names = useNames();
  const { data, error, reload } = useLoad(() => db.list<Call>('calls', { order: ['started_at', false], limit: 300 }));
  const rows = (data || []).filter((c) => tab === 'all' || (tab === 'voicemail' ? c.status === 'voicemail' : c.status === 'missed' || c.status === 'closed'));
  return (
    <div className="screen">
      <Bar title="Calls" />
      <Seg value={tab} onChange={setTab} options={[['all', 'All'], ['missed', 'Missed'], ['voicemail', 'Voicemail']]} />
      {error && <ErrorNote error={error} retry={reload} />}
      {!data && !error && <Skeleton />}
      {data && (rows.length ? (
        <div className="list" style={{ marginTop: 12 }}>
          {rows.map((c) => (
            <Link key={c.id} to={`/me/phone/calls/${c.id}`}>
              <Icon n={c.status === 'voicemail' ? 'mic' : c.direction === 'out' ? 'up' : 'phone'} />
              <span className="list__main">
                <span className="list__t" style={{ fontWeight: c.read_at ? 500 : 700, color: ['missed', 'closed'].includes(c.status) ? 'var(--red, #E5484D)' : undefined }}>{names[c.caller] || local(c.caller) || 'Hidden number'}</span>
                <span className="list__s">{c.direction === 'out' ? 'You called back' : STATUS[c.status]}{c.talk_seconds ? ` · ${mmss(c.talk_seconds)}` : ''}{c.transcript ? ' · transcript' : ''}</span>
              </span>
              <span className="list__end">{ago(c.started_at)}</span>
            </Link>
          ))}
        </div>
      ) : <Empty title={tab === 'all' ? 'No calls yet' : tab === 'missed' ? 'No missed calls' : 'No voicemail'} />)}
    </div>
  );
}

function CallDetail({ id }: { id: string }) {
  const { toast } = useApp();
  const nav = useNavigate();
  const names = useNames();
  const { data, error, reload } = useLoad(() => db.one<Call>('calls', { id }), [id]);
  const [url, setUrl] = useState('');
  const { busy, err, run } = useAction();
  useEffect(() => { if (data && !data.read_at) db.update('calls', { id }, { read_at: new Date().toISOString() }).catch(() => {}); }, [data, id]);
  if (!data) return <div className="screen"><Bar title="Call" />{error ? <ErrorNote error={error} retry={reload} /> : <Skeleton />}</div>;
  const c = data;
  const name = names[c.caller];
  const recorded = c.recording_kind && !c.recording_gone;
  const days = Math.max(0, 90 - Math.floor((Date.now() - Date.parse(c.started_at)) / 864e5));
  return (
    <div className="screen">
      <Bar title={c.status === 'voicemail' ? 'Voicemail' : 'Call'} />
      <p className="h2">{name || local(c.caller) || 'Hidden number'}</p>
      {name && <p className="small">{local(c.caller)}</p>}
      <div className="tile adm__kv" style={{ marginTop: 16 }}>
        <span>When</span><b>{dayMonth(c.started_at)}, {time(c.started_at)}</b>
        <span>What happened</span><b>{c.direction === 'out' ? 'You called back' : STATUS[c.status]}{c.outside_hours && c.status !== 'closed' ? ' · after hours' : ''}</b>
        {c.talk_seconds > 0 && <><span>Talk time</span><b>{mmss(c.talk_seconds)}</b></>}
        {c.wait_seconds > 0 && <><span>On hold</span><b>{mmss(c.wait_seconds)}</b></>}
      </div>

      {recorded && (
        <section className="sec">
          <div className="sec__h"><span className="k">{c.recording_kind === 'voicemail' ? 'Message' : 'Recording'}</span><span className="tiny">Kept {days} more {days === 1 ? 'day' : 'days'}</span></div>
          {url ? <audio controls autoPlay src={url} style={{ width: '100%' }} /> : (
            <button className="btn btn--block" disabled={busy} onClick={() => run(async () => setUrl((await server<{ url: string }>('phone', { a: 'play', id })).url))}><Icon n="play" s={16} /> {busy ? 'Opening' : 'Play'}</button>
          )}
        </section>
      )}
      {c.recording_gone && <p className="tiny" style={{ marginTop: 16 }}>The recording was deleted after 90 days.</p>}

      {(c.transcript || c.transcript_status === 'pending') && (
        <section className="sec">
          <div className="sec__h"><span className="k">Transcript</span></div>
          <p style={{ whiteSpace: 'pre-wrap', lineHeight: 1.6 }}>{c.transcript || 'Transcribing. This takes a minute or two.'}</p>
        </section>
      )}

      {c.caller && (
        <div className="btns btns--2" style={{ marginTop: 24 }}>
          <button className="btn btn--fill" disabled={busy} onClick={() => run(async () => {
            const r = await server<{ ringing: string }>('phone', { a: 'callback', number: c.caller });
            toast(`Ringing you on ${local(r.ringing)}. Pick up and we’ll connect ${name || 'them'} from your business number.`);
          })}>Call back</button>
          {!name && <button className="btn" disabled={busy} onClick={() => run(async () => {
            const row = await db.insert<Contact>('contacts', { name: local(c.caller), phone: local(c.caller), source: 'manual', stage: 'lead', how_met: { via: 'manual', place: 'Called your business line', at: c.started_at } });
            toast('Saved to Network. Add their name there.'); nav(`/network/${row.id}`);
          })}>Save to Network</button>}
        </div>
      )}
      {err && <p className="err" role="alert">{err}</p>}
    </div>
  );
}

function Settings() {
  const { me, toast } = useApp();
  const { data: line, error, reload } = useLine();
  if (!line) return <div className="screen"><Bar title="Line settings" />{error ? <ErrorNote error={error} retry={reload} /> : <Skeleton />}</div>;
  return (
    <div className="screen">
      <Bar title="Line settings" />
      <LineSettingsForm initial={line.settings} uploadAs={me.id} toast={toast} onSave={async (settings) => {
        const r = await server<{ settings: PhoneSettings }>('phone', { a: 'save', settings });
        toast('Saved. Your line uses it from the next call.');
        return r.settings;
      }} />
    </div>
  );
}

const blankOption = (taken: string[]): PhoneMenuOption => ({ key: String([1, 2, 3, 4, 5, 6, 7, 8, 9].find((k) => !taken.includes(String(k))) || 9), label: '', action: 'ring', forward: [], text: '' });

/** Every setting of a line. Used by the member (Me → Business line) and by the team (Admin → Phone numbers).
 *  uploadAs: the member whose folder audio goes into; without it, recorded audio can be kept or removed but not uploaded. */
export function LineSettingsForm({ initial, onSave, uploadAs, toast }: { initial: PhoneLine['settings']; onSave: (s: PhoneSettings) => Promise<PhoneSettings>; uploadAs?: string; toast: (m: string) => void }) {
  const [s, setS] = useState<PhoneSettings>(() => phoneSettings(initial));
  const [fwd, setFwd] = useState(() => [0, 1, 2].map((i) => (s.forward[i] ? local(s.forward[i]) : '')));
  const { busy, err, run } = useAction();
  const [uploading, setUploading] = useState('');
  const greetRef = useRef<HTMLInputElement>(null), holdRef = useRef<HTMLInputElement>(null);
  const set = (p: Partial<PhoneSettings>) => setS({ ...s, ...p });
  const setMenu = (p: Partial<PhoneSettings['menu']>) => set({ menu: { ...s.menu, ...p } });
  const setOpt = (i: number, p: Partial<PhoneMenuOption>) => setMenu({ options: s.menu.options.map((o, j) => (j === i ? { ...o, ...p } : o)) });
  const toggleDay = (d: number) => set({ hours: { ...s.hours, days: s.hours.days.includes(d) ? s.hours.days.filter((x) => x !== d) : [...s.hours.days, d].sort() } });
  const upload = (key: 'greeting_audio' | 'hold_music') => async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]; e.target.value = '';
    if (!file || !uploadAs) return;
    if (!/^audio\/(mpeg|mp3|wav|x-wav)$/.test(file.type) || file.size > 5 * 1024 * 1024) return toast('Use an MP3 or WAV file up to 5 MB.');
    if (DEMO || !sb) return toast('Demo: audio uploads once the app is live.');
    setUploading(key);
    try {
      const path = `${uploadAs}/phone/${key}-${Date.now()}.${file.type.includes('wav') ? 'wav' : 'mp3'}`;
      const { error: e2 } = await sb.storage.from('photos').upload(path, file, { contentType: file.type });
      if (e2) throw e2;
      set({ [key]: sb.storage.from('photos').getPublicUrl(path).data.publicUrl });
      toast('Uploaded. Save to use it.');
    } catch { toast('Upload failed. Please try again.'); } finally { setUploading(''); }
  };
  const audioRow = (key: 'greeting_audio' | 'hold_music', ref: React.RefObject<HTMLInputElement | null>) => s[key]
    ? <button className="btn btn--sm" onClick={() => set({ [key]: '' })}>Remove</button>
    : uploadAs ? <><button className="btn btn--sm" disabled={!!uploading} onClick={() => ref.current?.click()}>{uploading === key ? 'Uploading' : 'Upload'}</button>
      <input ref={ref} type="file" accept="audio/mpeg,audio/wav" hidden onChange={upload(key)} /></> : null;
  return (
    <>
      <p className="k">Caller greeting</p>
      <Field label="What callers hear first" hint="Read out in a clear voice. Or upload your own recording.">
        <textarea className="input" rows={3} maxLength={400} value={s.greeting} onChange={(e) => set({ greeting: e.target.value })} />
      </Field>
      <div className="pill-row">
        <span className="list__main"><span className="list__t">Recorded greeting</span><span className="list__s">{s.greeting_audio ? 'Your upload plays instead of the text' : 'None, the text above is read out'}</span></span>
        {audioRow('greeting_audio', greetRef)}
      </div>

      <div className="pill-row" style={{ marginTop: 24 }}>
        <span className="list__main"><span className="list__t">Caller menu</span><span className="list__s">“For sales, press 1.” Played after the greeting while you’re open. No key pressed rings your phones as usual.</span></span>
        <Switch on={s.menu.on} onChange={(v) => setMenu({ on: v, options: v && !s.menu.options.length ? [{ ...blankOption([]), label: 'sales' }] : s.menu.options })} label="Caller menu" />
      </div>
      {s.menu.on && (
        <div className="tile" style={{ marginTop: 8 }}>
          {s.menu.options.map((o, i) => (
            <div key={i} style={{ borderBottom: '1px solid var(--line)', paddingBottom: 12, marginBottom: 12 }}>
              <div className="grid2">
                <Field label="Key">
                  <select className="input" value={o.key} onChange={(e) => setOpt(i, { key: e.target.value })}>
                    {[1, 2, 3, 4, 5, 6, 7, 8, 9].map((k) => <option key={k} value={String(k)} disabled={String(k) !== o.key && s.menu.options.some((x) => x.key === String(k))}>{k}</option>)}
                  </select>
                </Field>
                <Field label="Name"><input className="input" maxLength={60} placeholder="sales" value={o.label} onChange={(e) => setOpt(i, { label: e.target.value })} /></Field>
              </div>
              <div style={{ marginTop: 8 }}><Seg value={o.action} onChange={(v) => setOpt(i, { action: v })} options={[['ring', 'Ring a phone'], ['voicemail', 'Take a message'], ['info', 'Read out info']]} /></div>
              {o.action === 'ring' && (
                <Field label="Ring" hint={`Leave empty to ring your forwarding numbers. Up to 3, separated by commas.`}>
                  <input className="input" type="tel" placeholder="0803 123 4567" value={o.forward.map(local).join(', ')}
                    onChange={(e) => setOpt(i, { forward: e.target.value.split(',').map((x) => x.trim()).filter(Boolean) })} />
                </Field>
              )}
              {o.action === 'info' && (
                <Field label="Callers hear" hint="Then the menu plays again.">
                  <textarea className="input" rows={2} maxLength={600} placeholder="We are at 12 Allen Avenue, Ikeja, open Monday to Saturday." value={o.text} onChange={(e) => setOpt(i, { text: e.target.value })} />
                </Field>
              )}
              <button className="btn btn--sm" style={{ marginTop: 8 }} onClick={() => setMenu({ options: s.menu.options.filter((_, j) => j !== i) })}>Remove option {o.key}</button>
            </div>
          ))}
          {s.menu.options.length < 9 && <button className="btn btn--sm" onClick={() => setMenu({ options: [...s.menu.options, blankOption(s.menu.options.map((o) => o.key))] })}><Icon n="plus" s={14} /> Add an option</button>}
          <Field label="Menu prompt" hint={<>Leave empty and callers hear: “{menuPrompt({ ...s.menu, prompt: '' }) || 'For sales, press 1.'}”</>}>
            <textarea className="input" rows={2} maxLength={400} value={s.menu.prompt} onChange={(e) => setMenu({ prompt: e.target.value })} />
          </Field>
        </div>
      )}

      <p className="k" style={{ marginTop: 24 }}>Business hours</p>
      <div className="row-gap" style={{ marginTop: 8 }}>{DAY_NAMES.map((d, i) => <button key={d} className="chip" aria-pressed={s.hours.days.includes(i)} onClick={() => toggleDay(i)}>{d.slice(0, 3)}</button>)}</div>
      <div className="grid2" style={{ marginTop: 12 }}>
        <Field label="Open"><input className="input" type="time" value={s.hours.start} onChange={(e) => set({ hours: { ...s.hours, start: e.target.value } })} /></Field>
        <Field label="Close"><input className="input" type="time" value={s.hours.end} onChange={(e) => set({ hours: { ...s.hours, end: e.target.value } })} /></Field>
      </div>
      <Field label="When you’re closed, callers hear"><textarea className="input" rows={2} maxLength={400} value={s.closed_message} onChange={(e) => set({ closed_message: e.target.value })} /></Field>

      <p className="k" style={{ marginTop: 24 }}>Forward calls to</p>
      {fwd.map((v, i) => (
        <Field key={i} label={i === 0 ? 'Main phone' : `Another phone ${i}`}>
          <input className="input" type="tel" inputMode="tel" placeholder="0803 123 4567" value={v} onChange={(e) => setFwd(fwd.map((x, j) => (j === i ? e.target.value : x)))} />
        </Field>
      ))}
      <div style={{ marginTop: 8 }}><Seg value={s.ring} onChange={(v) => set({ ring: v })} options={[['order', 'One after another'], ['together', 'All at once']]} /></div>
      <p className="tiny" style={{ marginTop: 6 }}>Nigerian mobile numbers only. Calls show the business number, so you know it’s a customer.</p>

      <div className="list" style={{ marginTop: 20 }}>
        <div className="pill-row"><span className="list__main"><span className="list__t">Call queue</span><span className="list__s">When you’re on a call, the next caller holds instead of hearing busy</span></span><Switch on={s.queue} onChange={(v) => set({ queue: v })} label="Call queue" /></div>
        <div className="pill-row">
          <span className="list__main"><span className="list__t">Hold music</span><span className="list__s">{s.hold_music ? 'Your upload' : 'The standard tone'}</span></span>
          {audioRow('hold_music', holdRef)}
        </div>
        <div className="pill-row"><span className="list__main"><span className="list__t">Record calls</span><span className="list__s">Kept 90 days, with a transcript. Callers hear “This call may be recorded.”</span></span><Switch on={s.record} onChange={(v) => set({ record: v })} label="Record calls" /></div>
        <div className="pill-row"><span className="list__main"><span className="list__t">Voicemail</span><span className="list__s">When nobody answers or you’re closed. Up to 2 minutes</span></span><Switch on={s.voicemail} onChange={(v) => set({ voicemail: v })} label="Voicemail" /></div>
      </div>

      <button className="btn btn--fill btn--block" style={{ marginTop: 24 }} disabled={busy || !s.hours.days.length} onClick={() => run(async () => {
        const saved = await onSave({ ...s, forward: fwd.filter((x) => x.trim()), menu: { ...s.menu, options: s.menu.options.map((o) => ({ ...o, forward: o.forward.filter(Boolean) })) } });
        setS(saved); setFwd([0, 1, 2].map((i) => (saved.forward[i] ? local(saved.forward[i]) : '')));
      })}>{busy ? 'Saving' : 'Save'}</button>
      {err && <p className="err" role="alert">{err}</p>}
    </>
  );
}

type PlanInfo = { plan: PhonePlan; paid_until: string | null; suspended: boolean };

/** Free month, then a monthly payment in coins. Shown on the line's home screen and when Smart Analytics is locked. */
function Plan({ line, onPaid }: { line: PhoneLine; onPaid: () => unknown }) {
  const { me, toast } = useApp();
  const { data, reload } = useLoad(() => server<PlanInfo>('phone', { a: 'plan' }), [line.paid_until]);
  const { data: coins, reload: reloadCoins } = useLoad(() => db.list<Coin>('coins', { limit: 2000 }));
  const { busy, err, run } = useAction();
  if (!data) return null;
  const { plan } = data;
  const balance = (coins || []).reduce((t, c) => t + c.amount, 0);
  const until = data.paid_until ? Date.parse(data.paid_until) : 0;
  const left = until ? Math.ceil((until - Date.now()) / 864e5) : 0;
  const trial = !!me.phone_trial_at && until > 0 && until - Date.parse(me.phone_trial_at) <= (plan.trial_days + 1) * 864e5;
  const renew = () => run(async () => {
    await server('phone', { a: 'renew' });
    await Promise.all([reload(), reloadCoins(), onPaid()]);
    toast(`Paid. Your line is on for ${plan.days} more days.`);
  });
  const status = data.suspended ? 'Paused by the TSB team'
    : left > 0 ? `${trial ? 'Free' : 'Paid'} until ${dayMonth(new Date(until).toISOString())} · ${left} ${left === 1 ? 'day' : 'days'} left`
    : 'Not taking calls';
  return (
    <div className="tile" style={{ marginTop: 16 }}>
      <div className="sec__h" style={{ margin: 0 }}><span className="k k--gold">Your plan</span><span className="tiny">{status}</span></div>
      <p className="big amt" style={{ marginTop: 8 }}>{naira(plan.naira)}</p>
      <p className="small">A month, paid with <GoldCoin s={14} /> {plan.coins.toLocaleString('en-NG')} coins for {plan.days} days. Includes every feature: greeting, menu, queue, recordings, transcripts, voicemail and Smart Analytics.</p>
      {!data.suspended && (left <= 7 ? <>
        <p className="small" style={{ marginTop: 10 }}>You have <b>{balance.toLocaleString('en-NG')}</b> coins.</p>
        {balance >= plan.coins
          ? <button className="btn btn--fill btn--block" style={{ marginTop: 12 }} disabled={busy} onClick={renew}>{busy ? 'One moment' : `Pay ${plan.coins.toLocaleString('en-NG')} coins`}</button>
          : <Link to="/me/buy" className="btn btn--fill btn--block" style={{ marginTop: 12 }}>Buy {(plan.coins - balance).toLocaleString('en-NG')} more coins</Link>}
      </> : <button className="btn btn--block" style={{ marginTop: 12 }} disabled={busy || balance < plan.coins} onClick={renew}>{balance >= plan.coins ? `Pay ahead: ${plan.coins.toLocaleString('en-NG')} coins` : `You have ${balance.toLocaleString('en-NG')} coins`}</button>)}
      {err && <p className="err" role="alert">{err}</p>}
    </div>
  );
}

type Analytics = { open: boolean; until: string | null; stats?: PhoneStats; insights?: PhoneInsights | null; ai?: boolean; teaser?: { total: number; callBack: number; advice: number } };

function Insights() {
  const { data, error, reload } = useLoad(() => server<Analytics>('phone', { a: 'analytics' }));
  const { data: line, reload: reloadLine } = useLine();
  if (!data) return <div className="screen"><Bar title="Smart Analytics" />{error ? <ErrorNote error={error} retry={reload} /> : <Skeleton />}</div>;
  if (!data.open) {
    const t = data.teaser!;
    return (
      <div className="screen">
        <Bar title="Smart Analytics" />
        <p className="small">Smart Analytics comes with your business line. Renew the line and it opens again: who to call back first, the hours you miss most, when to stay open, and what callers keep asking for.</p>
        <div className="tile" style={{ marginTop: 16, }}>
          <p className="k">Last 30 days</p>
          <p className="big" style={{ marginTop: 6 }}>{t.total} calls</p>
          <p className="small">{t.callBack} {t.callBack === 1 ? 'person is' : 'people are'} waiting for a call back · {t.advice} {t.advice === 1 ? 'recommendation' : 'recommendations'} ready</p>
        </div>
        {line && <Plan line={line} onPaid={() => Promise.all([reload(), reloadLine()])} />}
      </div>
    );
  }

  const st = data.stats!;
  const max = Math.max(1, ...st.byHour.map((h) => h.calls));
  const open = st.byHour.map((h, i) => ({ ...h, i })).filter((h) => h.i >= 6 && h.i <= 22);
  return (
    <div className="screen">
      <Bar title="Smart Analytics" />
      <p className="small">Last {st.days} days, in Lagos time. Included with your business line.</p>

      <div className="adm__stats" style={{ marginTop: 12 }}>
        <div className="tile stat"><b>{st.total}</b><span>Calls{st.trend !== null ? ` · ${st.trend >= 0 ? '+' : ''}${st.trend}%` : ''}</span></div>
        <div className="tile stat"><b>{st.answerRate}%</b><span>Answered</span></div>
        <div className="tile stat"><b>{st.missed + st.voicemail}</b><span>Missed or voicemail</span></div>
        <div className="tile stat"><b>{st.newCallers}</b><span>New callers</span></div>
      </div>

      {data.insights && (
        <section className="sec">
          <div className="sec__h"><span className="k">What callers want</span><span className="tiny">From your transcripts</span></div>
          <p style={{ fontWeight: 600 }}>{data.insights.headline}</p>
          <ul className="list" style={{ marginTop: 8 }}>{data.insights.topics.map((t) => <li key={t.topic}><span className="list__main">{t.topic}</span><span className="list__end">{t.calls}</span></li>)}</ul>
          {!!data.insights.actions.length && <ul className="list" style={{ marginTop: 8 }}>{data.insights.actions.map((a) => <li key={a}><Icon n="check" s={16} /><span className="list__main">{a}</span></li>)}</ul>}
        </section>
      )}

      <section className="sec">
        <div className="sec__h"><span className="k">Do this next</span></div>
        <ul className="list">{st.advice.map((a) => <li key={a}><Icon n="star" s={16} /><span className="list__main" style={{ lineHeight: 1.5 }}>{a}</span></li>)}</ul>
      </section>

      {st.callBack.length > 0 && (
        <section className="sec">
          <div className="sec__h"><span className="k">Call back first</span></div>
          <ul className="list">{st.callBack.slice(0, 8).map((c) => (
            <li key={c.number}><span className="list__main"><span className="list__t">{c.name || local(c.number)}</span><span className="list__s">{c.tries > 1 ? `Tried ${c.tries} times · ` : ''}last {ago(c.last)}</span></span>
              <CallBack number={c.number} /></li>
          ))}</ul>
        </section>
      )}

      <section className="sec">
        <div className="sec__h"><span className="k">Calls by hour</span>{st.busiest && <span className="tiny">Busiest: {DAY_NAMES[st.busiest.day].slice(0, 3)} {hourRange(st.busiest.hour)}</span>}</div>
        <div style={{ display: 'grid', gridTemplateColumns: `repeat(${open.length}, 1fr)`, alignItems: 'end', gap: 3, height: 96 }} role="img" aria-label="Calls by hour of day, 6 AM to 10 PM">
          {open.map((h) => (
            <div key={h.i} title={`${hourRange(h.i)}: ${h.calls} calls, ${h.missed} missed`} style={{ display: 'flex', flexDirection: 'column', justifyContent: 'flex-end', height: '100%' }}>
              <div style={{ height: `${((h.calls - h.missed) / max) * 100}%`, background: 'var(--gold)', borderRadius: '2px 2px 0 0' }} />
              <div style={{ height: `${(h.missed / max) * 100}%`, background: 'var(--sub)', opacity: 0.6 }} />
            </div>
          ))}
        </div>
        <div style={{ display: 'flex', justifyContent: 'space-between' }} className="tiny"><span>6 AM</span><span>12 PM</span><span>6 PM</span><span>10 PM</span></div>
        <p className="tiny" style={{ marginTop: 6 }}><span style={{ color: 'var(--gold)' }}>■</span> answered · <span style={{ opacity: 0.6 }}>■</span> missed</p>
      </section>

      <section className="sec">
        <div className="sec__h"><span className="k">More</span></div>
        <ul className="list">
          <li><span className="list__main">Average talk time</span><span className="list__end">{mmss(st.avgTalk)}</span></li>
          <li><span className="list__main">Average time on hold</span><span className="list__end">{mmss(st.avgWait)}</span></li>
          <li><span className="list__main">Hung up while on hold</span><span className="list__end">{st.abandoned}</span></li>
          <li><span className="list__main">Calls outside your hours</span><span className="list__end">{st.outsideHours}</span></li>
          <li><span className="list__main">People who called more than once</span><span className="list__end">{st.repeatCallers}</span></li>
        </ul>
      </section>
    </div>
  );
}

function CallBack({ number }: { number: string }) {
  const { toast } = useApp();
  const { busy, run } = useAction();
  return <button className="btn btn--sm" disabled={busy} onClick={() => run(async () => {
    try { const r = await server<{ ringing: string }>('phone', { a: 'callback', number }); toast(`Ringing you on ${local(r.ringing)} first.`); } catch (e) { toast((e as Error).message); }
  })}>Call</button>;
}
