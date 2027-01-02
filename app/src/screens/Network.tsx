// C1–C4, D1–D3: People, a contact, log a card, exchange cards, inbox, email, meetings.
import { useMemo, useState } from 'react';
import { Link, useLocation, useNavigate, matchPath } from 'react-router-dom';
import { db, server, DEMO } from '../lib/data';
import type { Booking, Contact, Message, Pack, Rsvp, Stage, TsbEvent } from '../lib/types';
import { ago, dayMonth, initials, lagosToday, ordinal, time, weekday, firstName } from '../lib/format';
import { cardToken, parseVcf, share } from '../lib/platform';
import { Bar, Empty, ErrorNote, Field, Icon, Seg, Sheet, Skeleton, useAction, useApp, useLoad } from '../ui/kit';
import { Scanner } from '../ui/Scanner';

export default function Network() {
  const { pathname } = useLocation();
  const m = (p: string) => matchPath(p, pathname);
  if (m('/network/new')) return <LogCard />;
  if (m('/network/:id')) return <ContactView />;
  if (m('/inbox/new')) return <Compose />;
  if (m('/inbox/:id')) return <Thread />;
  if (m('/exchange')) return <Exchange />;
  if (m('/events/new')) return <NewEvent />;
  if (m('/events/:id')) return <EventView />;
  return <Hub />;
}

function Hub() {
  const { pathname } = useLocation();
  const nav = useNavigate();
  const tab = pathname.startsWith('/inbox') ? 'inbox' : pathname.startsWith('/meetings') ? 'meetings' : pathname.startsWith('/events') ? 'events' : 'people';
  const { data: unread } = useLoad(() => db.list<Message>('messages', { limit: 200 }).then((m) => m.filter((x) => !x.read_at && x.direction === 'in').length));
  return (
    <div className="screen">
      <div className="top">
        <h1 className="h1" style={{ fontSize: 30 }}>Network</h1>
        <Link to="/network/new" className="btn btn--fill btn--sm"><Icon n="card" s={16} />Log a card</Link>
      </div>
      <Seg value={tab} onChange={(v) => nav(v === 'people' ? '/network' : `/${v}`)} options={[['people', 'People'], ['inbox', `Inbox${unread ? ` · ${unread}` : ''}`], ['meetings', 'Meetings'], ['events', 'Events']]} />
      <div style={{ marginTop: 16 }}>{tab === 'people' ? <People /> : tab === 'inbox' ? <Inbox /> : tab === 'meetings' ? <Meetings /> : <Events />}</div>
    </div>
  );
}

const STAGES: Stage[] = ['new', 'lead', 'warm', 'meeting', 'client', 'partner'];
const stageLabel = (s: Stage) => s[0].toUpperCase() + s.slice(1);
const howMet = (c: Contact) => {
  const h = c.how_met || {};
  if (c.source === 'page' || h.via === 'scan') return `Scanned your card${h.place ? ` · ${h.place}` : ''}`;
  if (h.via === 'exchange') return `Exchanged cards${h.place ? ` · ${h.place}` : ''}`;
  if (h.card_no) return `You gave them card #${h.card_no}${h.place ? ` · ${h.place}` : ''}`;
  return c.role || 'Added by you';
};

function People() {
  const { data, error, reload } = useLoad(() => db.list<Contact>('contacts', { order: ['created_at', false], limit: 1000 }));
  const [f, setF] = useState<'all' | 'new' | 'follow' | 'client' | 'partner'>('all');
  const [q, setQ] = useState('');
  const today = lagosToday();
  const list = useMemo(() => (data || []).filter((c) =>
    (f === 'all' || (f === 'new' && c.stage === 'new') || (f === 'follow' && c.follow_up && c.follow_up <= today) || c.stage === f) &&
    (!q || `${c.name} ${c.role} ${c.email}`.toLowerCase().includes(q.toLowerCase()))), [data, f, q, today]);
  if (!data) return error ? <ErrorNote error={error} retry={reload} /> : <Skeleton />;
  if (!data.length) return <EmptyNetwork />;
  const n = (k: typeof f) => (data || []).filter((c) => (k === 'new' ? c.stage === 'new' : k === 'follow' ? c.follow_up && c.follow_up <= today : c.stage === k)).length;
  return (
    <>
      <label className="input" style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
        <Icon n="search" s={18} /><span className="sr">Search</span>
        <input style={{ border: 0, outline: 0, background: 'none', flex: 1, minWidth: 0 }} placeholder={`Search ${data.length} people`} value={q} onChange={(e) => setQ(e.target.value)} />
      </label>
      <div className="chips" style={{ marginTop: 10 }}>
        {([['all', 'All'], ['new', `New · ${n('new')}`], ['follow', `Follow up · ${n('follow')}`], ['client', 'Clients'], ['partner', 'Partners']] as const).map(([k, l]) => (
          <button key={k} className="chip" aria-pressed={f === k} onClick={() => setF(k)}>{l}</button>
        ))}
      </div>
      <div className="list" style={{ marginTop: 6 }}>
        {list.map((c) => (
          <Link key={c.id} to={`/network/${c.id}`}>
            <span className="av">{initials(c.name)}</span>
            <span className="list__main"><span className="list__t">{c.name}</span><span className="list__s">{howMet(c)}</span></span>
            {c.follow_up && c.follow_up <= today ? <span className="tag tag--fill">Follow up</span> : c.stage !== 'lead' && <span className={`tag${c.stage === 'client' ? ' tag--gold' : ''}`}>{stageLabel(c.stage)}</span>}
          </Link>
        ))}
        {!list.length && <p className="small" style={{ padding: '20px 0' }}>No one matches.</p>}
      </div>
      <Link to="/exchange" className="btn btn--block" style={{ marginTop: 16 }}><Icon n="swap" s={18} />Exchange cards</Link>
    </>
  );
}

function EmptyNetwork() {
  const nav = useNavigate();
  const { toast } = useApp();
  const importFile = async (file?: File) => {
    if (!file) return;
    const people = parseVcf(await file.text());
    for (const p of people.slice(0, 500)) await db.insert('contacts', { ...p, source: 'import', stage: 'lead', how_met: { via: 'manual' } });
    toast(`${people.length} contacts imported.`);
    nav(0);
  };
  return (
    <Empty title="Your network starts with a card.">
      <p className="small">Hand over a card, or exchange cards with another holder. When people email you, book a meeting or send their details back, they’ll appear here.</p>
      <div className="btns btns--2">
        <Link className="btn btn--fill" to="/exchange">Exchange cards</Link>
        <label className="btn" style={{ cursor: 'pointer' }}>Import contacts<input type="file" accept=".vcf,text/vcard" className="sr" onChange={(e) => importFile(e.target.files?.[0])} /></label>
      </div>
    </Empty>
  );
}

function ContactView() {
  const id = useLocation().pathname.split('/').pop();
  const nav = useNavigate();
  const { toast } = useApp();
  const { data, error, reload, setData } = useLoad(async () => {
    const c = await db.one<Contact>('contacts', { id });
    const msgs = c ? await db.list<Message>('messages', { eq: { contact_id: c.id }, order: ['created_at', false] }) : [];
    return { c, msgs };
  }, [id]);
  const [note, setNote] = useState<string | null>(null);
  const [follow, setFollow] = useState(false);
  if (!data) return <><Bar />{error ? <ErrorNote error={error} retry={reload} /> : <Skeleton />}</>;
  const c = data.c;
  if (!c) return <><Bar /><Empty title="Contact not found." /></>;
  const patch = async (p: Partial<Contact>) => { setData({ ...data, c: { ...c, ...p } }); await db.update('contacts', { id: c.id }, p); };
  const h = c.how_met || {};
  const wa = c.phone.replace(/\D/g, '');
  const timeline = [
    ...data.msgs.map((m) => ({ at: m.created_at, t: m.source === 'booking' ? `Meeting booked · ${m.subject.replace('Booked: ', '')}` : m.direction === 'out' ? `You emailed: ${m.subject}` : `${firstName(c.name)} emailed you${m.source === 'page' ? ' from your page' : ''}` })),
    { at: c.created_at, t: howMet(c) },
  ];
  return (
    <div className="screen">
      <Bar right={<button className="bar__btn" aria-label="Delete contact" onClick={async () => { if (confirm(`Remove ${c.name} from your network?`)) { await db.remove('contacts', { id: c.id }); toast('Removed.'); nav('/network'); } }}><Icon n="more" /></button>} />
      <div style={{ display: 'flex', gap: 14, alignItems: 'center' }}>
        <span className="av" style={{ width: 60, height: 60, fontSize: 20 }}>{initials(c.name)}</span>
        <div><h1 className="h2">{c.name}</h1><p className="small">{c.role || 'Add their role'}</p></div>
      </div>
      <div className="seg" style={{ marginTop: 18 }} role="group" aria-label="Stage">
        {STAGES.slice(1).map((s) => <button key={s} aria-pressed={c.stage === s} onClick={() => patch({ stage: s })} style={{ fontSize: 12 }}>{stageLabel(s)}</button>)}
      </div>
      <div className="grid3" style={{ marginTop: 12, gridTemplateColumns: 'repeat(4, 1fr)' }}>
        <a className="act" style={{ alignItems: 'center', minHeight: 72 }} href={c.phone ? `tel:${c.phone}` : undefined} aria-disabled={!c.phone}><Icon n="phone" /><b>Call</b></a>
        <a className="act" style={{ alignItems: 'center', minHeight: 72 }} href={wa ? `https://wa.me/${wa}` : undefined} target="_blank" rel="noreferrer"><Icon n="wa" /><b>WhatsApp</b></a>
        <Link className="act" style={{ alignItems: 'center', minHeight: 72 }} to={`/inbox/new?to=${encodeURIComponent(c.email)}&c=${c.id}`}><Icon n="mail" /><b>Email</b></Link>
        <button className="act" style={{ alignItems: 'center', minHeight: 72 }} onClick={() => setNote(c.notes)}><Icon n="edit" /><b>Note</b></button>
      </div>

      <div className="tile tile--dark bk" style={{ marginTop: 12, display: 'flex', gap: 12 }}>
        <Icon n="card" />
        <div><p className="k">How you met</p><p style={{ fontWeight: 600, marginTop: 4 }}>{howMet(c)}</p>{h.at && <p className="small">{h.card_no ? `Card #${h.card_no} · ` : ''}{dayMonth(h.at)}, {time(h.at)}</p>}</div>
      </div>

      <div className="tile" style={{ marginTop: 8, display: 'flex', gap: 12, alignItems: 'center' }}>
        <Icon n="bell" />
        <div className="list__main">
          <p style={{ fontWeight: 600 }}>{c.follow_up ? `Follow up ${c.follow_up <= lagosToday() ? 'today' : weekday(c.follow_up + 'T12:00:00Z') + ' ' + dayMonth(c.follow_up + 'T12:00:00Z')}` : 'No follow-up set'}</p>
          {c.follow_reason && <p className="small">{c.follow_reason}</p>}
        </div>
        {c.follow_up ? <button className="btn btn--fill btn--sm" onClick={() => patch({ follow_up: null, follow_reason: '' })}>Done</button> : <button className="btn btn--sm" onClick={() => setFollow(true)}>Set</button>}
      </div>

      {c.notes && <div className="note" style={{ marginTop: 20 }} onClick={() => setNote(c.notes)}><p className="k" style={{ marginBottom: 6 }}>Note</p>{c.notes}</div>}

      <section className="sec">
        <div className="sec__h"><span className="k">Timeline</span></div>
        <ul className="timeline">{timeline.map((t, i) => <li key={i}><span>{t.t}</span><time>{dayMonth(t.at)}</time></li>)}</ul>
        {c.source !== 'page' && <p className="tiny" style={{ marginTop: 10 }}>Added to your Network. We’ll link their visit if they scan.</p>}
      </section>

      <Sheet open={note !== null} onClose={() => setNote(null)} label="Note">
        <h2 className="h3">Note on {firstName(c.name)}</h2>
        <textarea className="input" style={{ marginTop: 12 }} value={note || ''} onChange={(e) => setNote(e.target.value)} autoFocus />
        <button className="btn btn--fill btn--block" style={{ marginTop: 12 }} onClick={async () => { await patch({ notes: note || '' }); setNote(null); }}>Save note</button>
      </Sheet>
      <FollowSheet open={follow} onClose={() => setFollow(false)} onSave={(d, r) => { patch({ follow_up: d, follow_reason: r }); setFollow(false); }} />
    </div>
  );
}

function FollowSheet({ open, onClose, onSave }: { open: boolean; onClose: () => void; onSave: (date: string, reason: string) => void }) {
  const [d, setD] = useState(new Date(Date.now() + 3 * 864e5).toISOString().slice(0, 10));
  const [r, setR] = useState('');
  return (
    <Sheet open={open} onClose={onClose} label="Follow-up">
      <h2 className="h3">Remind me to follow up</h2>
      <Field label="On"><input className="input" type="date" value={d} onChange={(e) => setD(e.target.value)} /></Field>
      <Field label="Why (optional)"><input className="input" value={r} onChange={(e) => setR(e.target.value)} placeholder="Send the deck" /></Field>
      <button className="btn btn--fill btn--block" style={{ marginTop: 16 }} onClick={() => onSave(d, r)}>Save</button>
    </Sheet>
  );
}

/** C3: who you just handed a card to. Every card is numbered. */
function LogCard() {
  const nav = useNavigate();
  const { data: count } = useLoad(async () => {
    const [packs, handed] = await Promise.all([db.list<Pack>('my_packs', { order: ['created_at', false], limit: 1 }), db.list<Contact>('contacts', { eq: { source: 'handed' }, limit: 1000 })]);
    return { size: packs[0]?.size || 50, n: handed.length + 1 };
  });
  const [f, setF] = useState({ name: '', role: '', place: '', note: '', remind: true, phone: '', email: '' });
  const { busy, err, run } = useAction();
  const save = () => run(async () => {
    if (!f.name.trim()) throw new Error('Add their name.');
    const c = await db.insert<Contact>('contacts', {
      name: f.name.trim(), role: f.role.trim(), phone: f.phone.trim(), email: f.email.trim(), notes: f.note.trim(), source: 'handed', stage: 'lead',
      how_met: { via: 'handed', card_no: count?.n, place: f.place.trim(), at: new Date().toISOString() },
      follow_up: f.remind ? new Date(Date.now() + 3 * 864e5).toISOString().slice(0, 10) : null, follow_reason: f.remind ? 'If they haven’t reached out' : '',
    });
    nav(`/network/${c.id}`, { replace: true });
  });
  return (
    <div className="screen">
      <Bar title="Log a card" />
      {count && <p className="k k--gold" style={{ marginTop: 4 }}>Your {ordinal(Math.min(count.n, count.size))} of {count.size}</p>}
      <h1 className="h2" style={{ margin: '6px 0 18px' }}>Who did you give it to?</h1>
      <Field label="Name"><input className="input" autoFocus value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} /></Field>
      <Field label="Company or role (optional)"><input className="input" value={f.role} onChange={(e) => setF({ ...f, role: e.target.value })} /></Field>
      <div className="grid2" style={{ marginTop: 14 }}>
        <Field label="Phone"><input className="input" inputMode="tel" value={f.phone} onChange={(e) => setF({ ...f, phone: e.target.value })} /></Field>
        <Field label="Email"><input className="input" type="email" value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} /></Field>
      </div>
      <Field label="Where"><input className="input" placeholder="AfroTech Summit, Lagos" value={f.place} onChange={(e) => setF({ ...f, place: e.target.value })} /></Field>
      <Field label="Note (optional)"><textarea className="input" style={{ minHeight: 80 }} value={f.note} onChange={(e) => setF({ ...f, note: e.target.value })} /></Field>
      <label className="pill-row" style={{ marginTop: 8 }}>
        <span className="list__main"><span className="list__t">Remind me to follow up</span><span className="list__s">In 3 days, if they haven’t reached out</span></span>
        <input type="checkbox" checked={f.remind} onChange={(e) => setF({ ...f, remind: e.target.checked })} style={{ width: 22, height: 22 }} />
      </label>
      <button className="btn btn--fill btn--block" style={{ marginTop: 18 }} disabled={busy} onClick={save}>Save to Network</button>
      {err && <p className="err">{err}</p>}
    </div>
  );
}

/** C4: scan another TSB Card; you land in each other's Network. Any other QR is saved as a link. */
function Exchange() {
  const nav = useNavigate();
  const [res, setRes] = useState<{ name: string; role: string; tier: string } | null>(null);
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const onCode = async (text: string) => {
    if (busy || res) return;
    setBusy(true);
    const token = cardToken(text);
    try {
      if (token) setRes(await server('me', { a: 'exchange', token }));
      else {
        const c = await db.insert<Contact>('contacts', { name: text.replace(/^https?:\/\//, '').slice(0, 60), role: '', notes: text, source: 'manual', stage: 'lead', how_met: { via: 'manual', at: new Date().toISOString() } });
        nav(`/network/${c.id}`);
      }
    } catch (e) { setErr((e as Error).message); setBusy(false); }
  };
  return (
    <div className="screen">
      <Bar title="Exchange cards" back="/network" />
      <Scanner onCode={onCode} hint="Point at the back of their TSB Card" />
      {res ? (
        <div className="tile" style={{ marginTop: 16, display: 'flex', gap: 12, alignItems: 'center', background: '#fff', color: 'var(--ink)' }}>
          <span className="av">{initials(res.name)}</span>
          <span className="list__main"><span className="list__t">{res.name} · TSB {res.tier === 'premium' ? 'Premium' : 'Pro'}</span><span className="list__s" style={{ color: 'var(--muted)' }}>Added to your Network. You’re in theirs too.</span></span>
          <Link to="/network" className="btn btn--sm" style={{ color: 'var(--ink)', borderColor: 'var(--ink)' }}>View</Link>
        </div>
      ) : (
        <>
          <h2 className="h2" style={{ marginTop: 22 }}>Scan another TSB Card and you swap details both ways.</h2>
          <p className="small" style={{ marginTop: 8 }}>Any other QR code is saved as a link on a new contact.</p>
        </>
      )}
      {err && <p className="err">{err}</p>}
    </div>
  );
}

function Inbox() {
  const { data, error, reload } = useLoad(() => db.list<Message>('messages', { order: ['created_at', false], limit: 200 }));
  const { me } = useApp();
  const [f, setF] = useState<'all' | 'page' | 'booking'>('all');
  if (!data) return error ? <ErrorNote error={error} retry={reload} /> : <Skeleton />;
  const address = me.mailbox?.address || (me.email_handle ? `${me.email_handle}@tsbcard.ng` : '');
  const list = data.filter((m) => f === 'all' || m.source === f);
  return (
    <>
      <Link to="/me/email" className="tile tile--dark bk" style={{ display: 'flex', gap: 12, alignItems: 'center' }}>
        <Icon n="mail" />
        <span className="list__main"><span className="list__t">{address || 'Set up your email'}</span><span className="list__s">{me.tier === 'premium' ? (me.mailbox ? 'Your own email · connected' : 'Connect your own email') : me.forward_to ? `Forwarding to ${me.forward_to}` : 'Forwarding · off'}</span></span>
        <span className="small u">Manage</span>
      </Link>
      <div className="chips" style={{ marginTop: 12 }}>
        {([['all', 'All'], ['page', `From your page · ${data.filter((m) => m.source === 'page').length}`], ['booking', 'Meetings']] as const).map(([k, l]) => <button key={k} className="chip" aria-pressed={f === k} onClick={() => setF(k)}>{l}</button>)}
      </div>
      <div className="list" style={{ marginTop: 6 }}>
        {list.map((m) => (
          <Link key={m.id} to={`/inbox/${m.id}`} style={{ alignItems: 'flex-start' }}>
            <span className="av">{initials(m.direction === 'out' ? m.to_email : m.from_name || m.from_email)}</span>
            <span className="list__main">
              <span className="list__t" style={{ fontWeight: m.read_at ? 500 : 700 }}>{m.direction === 'out' ? `To ${m.to_email}` : m.from_name || m.from_email}</span>
              <span style={{ display: 'block', fontWeight: 600, fontSize: 14 }}>{m.subject}</span>
              <span className="list__s">{m.body}</span>
              {m.source !== 'mail' && <span className="tag tag--fill" style={{ marginTop: 6 }}>{m.source === 'page' ? 'From your page' : 'Meeting'}</span>}
            </span>
            <span className="list__end">{ago(m.created_at)}</span>
          </Link>
        ))}
        {!list.length && <Empty title="Nothing here yet."><p className="small">Emails people write on your page arrive here{me.tier === 'pro' ? ' and in your Gmail or Yahoo' : ''}.</p></Empty>}
      </div>
      <Link to="/inbox/new" className="btn btn--block" style={{ marginTop: 16 }}><Icon n="edit" s={18} />Write an email</Link>
      <p className="tiny" style={{ marginTop: 12 }}>TSB only shows conversations that started on your page or at your TSB address. It never reads the rest of your inbox.</p>
    </>
  );
}

function Thread() {
  const id = useLocation().pathname.split('/').pop();
  const { me } = useApp();
  const nav = useNavigate();
  const { data, error, reload } = useLoad(async () => {
    const m = await db.one<Message>('messages', { id });
    if (m && !m.read_at) db.update('messages', { id: m.id }, { read_at: new Date().toISOString() }).catch(() => {});
    return m;
  }, [id]);
  const [reply, setReply] = useState('');
  const { busy, err, run } = useAction();
  if (!data) return <><Bar title="Email" />{error ? <ErrorNote error={error} retry={reload} /> : <Skeleton />}</>;
  const m = data;
  const from = me.mailbox?.address || (me.email_handle ? `${me.email_handle}@tsbcard.ng` : 'your address');
  const offer = `Thanks for reaching out. Here are two times that work for me:\n\n• \n• \n\nOr book straight into my calendar from my page.\n\n${firstName(me.name)}`;
  return (
    <div className="screen">
      <Bar title="" />
      <h1 className="h2">{m.subject}</h1>
      <div style={{ display: 'flex', gap: 12, alignItems: 'center', marginTop: 14 }}>
        <span className="av av--sm">{initials(m.from_name || m.to_email)}</span>
        <div><p style={{ fontWeight: 600 }}>{m.direction === 'out' ? `To ${m.to_email}` : m.from_name}</p><p className="tiny">{m.direction === 'out' ? `From ${m.from_email}` : m.from_email} · {time(m.created_at)}, {dayMonth(m.created_at)}</p></div>
      </div>
      {m.source !== 'mail' && <p className="tile tile--dark bk small" style={{ marginTop: 14, color: '#fff' }}>{m.source === 'page' ? 'Sent from your TSB page' : 'Booked from your TSB page'}{me.tier === 'pro' && me.forward_to ? ' · also in your Gmail' : ''}</p>}
      <p style={{ whiteSpace: 'pre-wrap', marginTop: 18, lineHeight: 1.6 }}>{m.body}</p>
      {m.direction === 'in' && m.from_email && (
        <>
          <div className="btns btns--2" style={{ marginTop: 20 }}>
            <button className="btn btn--sm" onClick={() => setReply(offer)}><Icon n="cal" s={16} />Offer times</button>
            {m.contact_id ? <Link className="btn btn--sm" to={`/network/${m.contact_id}`}><Icon n="user" s={16} />In your Network</Link> : <span />}
          </div>
          <div className="tile" style={{ marginTop: 16 }}>
            <p className="k">{me.mailbox && !me.mailbox.host ? 'Replies go to' : 'Reply from'} {from}</p>
            <textarea className="input" style={{ marginTop: 8, minHeight: 110 }} placeholder="Write your reply…" value={reply} onChange={(e) => setReply(e.target.value)} />
            <button className="btn btn--fill btn--sm" style={{ marginTop: 10, marginLeft: 'auto' }} disabled={busy || !reply.trim()}
              onClick={() => run(async () => { await server('mail?a=send', { a: 'send', to: m.from_email, subject: m.subject.startsWith('Re:') ? m.subject : `Re: ${m.subject}`, body: reply, contact_id: m.contact_id }); nav('/inbox'); })}>
              <Icon n="send" s={16} />{busy ? 'Sending…' : 'Send'}
            </button>
            {err && <p className="err">{err}</p>}
          </div>
        </>
      )}
    </div>
  );
}

function Compose() {
  const params = new URLSearchParams(useLocation().search);
  const nav = useNavigate();
  const { me } = useApp();
  const [f, setF] = useState({ to: params.get('to') || '', subject: '', body: '' });
  const { busy, err, run } = useAction();
  const from = me.mailbox?.address || (me.email_handle ? `${me.email_handle}@tsbcard.ng` : '');
  return (
    <div className="screen">
      <Bar title="New email" />
      <p className="small">{me.mailbox && !me.mailbox.host ? `From ${me.name} via TSB. Replies go to ${from}` : `From ${from || '— set up your email in Me → Email'}`}</p>
      <Field label="To"><input className="input" type="email" value={f.to} onChange={(e) => setF({ ...f, to: e.target.value })} /></Field>
      <Field label="Subject"><input className="input" value={f.subject} onChange={(e) => setF({ ...f, subject: e.target.value })} /></Field>
      <Field label="Message"><textarea className="input" style={{ minHeight: 200 }} value={f.body} onChange={(e) => setF({ ...f, body: e.target.value })} /></Field>
      <button className="btn btn--fill btn--block" style={{ marginTop: 16 }} disabled={busy || !f.to || !f.body}
        onClick={() => run(async () => { await server('mail?a=send', { a: 'send', ...f, contact_id: params.get('c') }); nav('/inbox'); })}>
        <Icon n="send" s={18} />{busy ? 'Sending…' : 'Send'}
      </button>
      {err && <p className="err">{err}</p>}
    </div>
  );
}

function Meetings() {
  const { me } = useApp();
  const { data, error, reload } = useLoad(() => db.list<Booking>('bookings', { gte: ['starts_at', new Date(Date.now() - 3600e3).toISOString()], order: ['starts_at', true], limit: 50 }));
  if (!data) return error ? <ErrorNote error={error} retry={reload} /> : <Skeleton />;
  const h = me.hours;
  const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  return (
    <>
      <h2 className="h2" style={{ marginBottom: 10 }}>Booked from your page</h2>
      <div className="list">
        {data.map((b) => (
          <div key={b.id} style={{ display: 'flex', gap: 12, alignItems: 'center', minHeight: 64, padding: '10px 0', borderBottom: '1px solid var(--rule)' }}>
            <span className="av av--time">{weekday(b.starts_at)}<b>{dayMonth(b.starts_at).split(' ')[0]}</b></span>
            <span className="list__main"><span className="list__t">{b.guest_name}</span><span className="list__s">{time(b.starts_at)} · {b.minutes} min · {b.platform === 'zoom' ? 'Zoom' : 'Google Meet'}{b.note ? ` · ${b.note}` : ''}</span></span>
            <a className="iconbtn" href={`mailto:${b.guest_email}`} aria-label={`Email ${b.guest_name}`}><Icon n="mail" s={16} /></a>
          </div>
        ))}
        {!data.length && <p className="small" style={{ padding: '16px 0' }}>No meetings coming up. People book you from your page.</p>}
      </div>
      <Link to="/me/meetings" className="tile" style={{ display: 'block', marginTop: 20 }}>
        <p className="k">Your booking page</p>
        <p style={{ fontWeight: 600, marginTop: 6 }}>{h.days.map((d) => DAYS[d]).join(', ')} · {h.start}–{h.end} WAT</p>
        <p className="small">{h.lengths.join(' or ')} minutes · {h.platforms.map((p) => (p === 'zoom' ? 'Zoom' : 'Google Meet')).join(' or ')}</p>
        <p className="small u" style={{ marginTop: 8 }}>Change hours, lengths and links</p>
      </Link>
    </>
  );
}

// ---------- C5 Events: invites, RSVPs, guest list ----------
const inviteUrl = (e: TsbEvent) => `${location.origin}/e/${e.token}`;
const whenLong = (iso: string) => new Intl.DateTimeFormat('en-GB', { timeZone: 'Africa/Lagos', weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }).format(new Date(iso));

function Events() {
  const { data, error, reload } = useLoad(async () => {
    const [events, rsvps] = await Promise.all([db.list<TsbEvent>('events', { order: ['starts_at', true] }), db.list<Rsvp>('rsvps', { limit: 2000 })]);
    return { events, rsvps };
  });
  if (!data) return error ? <ErrorNote error={error} retry={reload} /> : <Skeleton />;
  return (
    <>
      <div className="list">
        {data.events.map((e) => {
          const yes = data.rsvps.filter((r) => r.event_id === e.id && r.answer === 'yes').length;
          return (
            <Link key={e.id} to={`/events/${e.id}`}>
              <span className="av av--time">{weekday(e.starts_at)}<b>{dayMonth(e.starts_at).split(' ')[0]}</b></span>
              <span className="list__main"><span className="list__t">{e.title}</span><span className="list__s">{time(e.starts_at)}{e.place ? ` · ${e.place}` : ''} · {yes} going</span></span>
              <Icon n="chev" s={18} />
            </Link>
          );
        })}
        {!data.events.length && <p className="small" style={{ padding: '16px 0' }}>No events yet. Invite people to a breakfast, a launch or a meetup. They answer from a link, no app needed.</p>}
      </div>
      <Link to="/events/new" className="btn btn--fill btn--block" style={{ marginTop: 16 }}><Icon n="plus" s={18} />New event</Link>
      <p className="tiny" style={{ marginTop: 10 }}>TSB handles the invite and the guest list. The event happens at your venue.</p>
    </>
  );
}

function NewEvent() {
  const nav = useNavigate();
  const [f, setF] = useState({ title: '', date: '', at: '18:00', place: '', details: '' });
  const { busy, err, run } = useAction();
  const save = () => run(async () => {
    if (!f.title.trim() || !f.date) throw new Error('Add a name and a date.');
    const e = await db.insert<TsbEvent>('events', { title: f.title.trim(), starts_at: new Date(`${f.date}T${f.at || '18:00'}:00+01:00`).toISOString(), place: f.place.trim(), details: f.details.trim(), ...(DEMO ? { token: Math.random().toString(16).slice(2) } : {}) });
    nav(`/events/${e.id}`, { replace: true });
  });
  return (
    <div className="screen">
      <Bar title="New event" />
      <Field label="Name"><input className="input" value={f.title} onChange={(e) => setF({ ...f, title: e.target.value })} placeholder="Founders’ breakfast" /></Field>
      <div className="grid2">
        <Field label="Date"><input className="input" type="date" value={f.date} onChange={(e) => setF({ ...f, date: e.target.value })} /></Field>
        <Field label="Time (WAT)"><input className="input" type="time" value={f.at} onChange={(e) => setF({ ...f, at: e.target.value })} /></Field>
      </div>
      <Field label="Where"><input className="input" value={f.place} onChange={(e) => setF({ ...f, place: e.target.value })} /></Field>
      <Field label="Details (optional)"><textarea className="input" rows={4} value={f.details} onChange={(e) => setF({ ...f, details: e.target.value })} /></Field>
      <button className="btn btn--fill btn--block" style={{ marginTop: 18 }} disabled={busy} onClick={save}>Create and get the invite link</button>
      {err && <p className="err">{err}</p>}
    </div>
  );
}

function EventView() {
  const id = useLocation().pathname.split('/').pop();
  const { toast } = useApp();
  const { data, error, reload } = useLoad(async () => {
    const e = await db.one<TsbEvent>('events', { id });
    return { e, rsvps: e ? await db.list<Rsvp>('rsvps', { eq: { event_id: e.id }, order: ['created_at', false] }) : [] };
  }, [id]);
  const [msg, setMsg] = useState('');
  const { busy, err, run } = useAction();
  if (!data) return <><Bar />{error ? <ErrorNote error={error} retry={reload} /> : <Skeleton />}</>;
  if (!data.e) return <><Bar /><Empty title="Event not found." /></>;
  const e = data.e;
  const by = (a: Rsvp['answer']) => data.rsvps.filter((r) => r.answer === a);
  return (
    <div className="screen">
      <Bar title="Event" />
      <p className="k">{whenLong(e.starts_at)}</p>
      <h1 className="h2" style={{ marginTop: 6 }}>{e.title}</h1>
      {e.place && <p className="small" style={{ marginTop: 4 }}>{e.place}</p>}
      <div className="stats" style={{ marginTop: 18 }}>
        <div className="stat"><b>{by('yes').length}</b><span>Going</span></div>
        <div className="stat"><b>{by('maybe').length}</b><span>Maybe</span></div>
        <div className="stat"><b>{by('no').length}</b><span>Can’t go</span></div>
      </div>
      <button className="btn btn--fill btn--block" style={{ marginTop: 18 }} onClick={async () => { const r = await share({ title: e.title, text: `You’re invited: ${e.title}, ${whenLong(e.starts_at)}`, url: inviteUrl(e) }); if (r === 'copied') toast('Invite link copied.'); }}><Icon n="share" s={18} />Share the invite</button>
      <section className="sec">
        <div className="sec__h"><span className="k">Guest list</span><span className="k">{data.rsvps.length}</span></div>
        <ul className="list">
          {data.rsvps.map((r) => <li key={r.id}><span className="av">{initials(r.name)}</span><span className="list__main"><span className="list__t">{r.name}</span>{r.email && <span className="list__s">{r.email}</span>}</span><span className={`tag${r.answer === 'yes' ? ' tag--fill' : ''}`}>{r.answer === 'yes' ? 'Going' : r.answer === 'maybe' ? 'Maybe' : 'Can’t go'}</span></li>)}
          {!data.rsvps.length && <li><span className="list__main small">No answers yet. Share the invite link.</span></li>}
        </ul>
      </section>
      <section className="sec">
        <div className="sec__h"><span className="k">Message guests</span></div>
        <textarea className="input" rows={3} placeholder="Parking is behind the main building." value={msg} onChange={(x) => setMsg(x.target.value)} aria-label="Message to guests" />
        <button className="btn btn--sm" style={{ marginTop: 10 }} disabled={busy || !msg.trim()} onClick={() => run(async () => { const r = await server<{ sent: number }>('me', { a: 'event-message', event: e.id, text: msg }); setMsg(''); toast(`Sent to ${r.sent} guest${r.sent === 1 ? '' : 's'} who left an email.`); })}>Email everyone going or maybe</button>
        {err && <p className="err">{err}</p>}
      </section>
    </div>
  );
}
