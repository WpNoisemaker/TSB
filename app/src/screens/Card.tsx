// E1–E5, F1–F3: the card twin, your page, insights, order more, upgrade, orders and cases.
import { useEffect, useState } from 'react';
import { Link, matchPath, useLocation, useNavigate } from 'react-router-dom';
import { catalog, db, server, sb, DEMO, WHATSAPP, WP_URL } from '../lib/data';
import type { Catalog, Pack, PageContent, PageEvent } from '../lib/types';
import { ago, naira, firstName, weekday, dayMonth } from '../lib/format';
import { openExternal } from '../lib/platform';
import { CardTwin, CardFace } from '../ui/CardTwin';
import { PhonePreview, FullPreview } from '../ui/PagePreview';
import { FONTS, fontHref, hex, onColour, BRAND_DEFAULT, type Brand, type Owner } from '../../server/page';
import { Bar, Check, CountUp, Empty, ErrorNote, Field, Icon, Seg, Skeleton, Switch, useAction, useApp, useLoad } from '../ui/kit';

export default function Card() {
  const { pathname } = useLocation();
  const m = (p: string) => matchPath(p, pathname);
  if (m('/card/page')) return <PageEditor />;
  if (m('/card/insights')) return <Insights />;
  if (m('/card/order')) return <OrderMore />;
  if (m('/card/upgrade')) return <Upgrade />;
  if (m('/card/orders')) return <Orders />;
  if (m('/card/cases')) return <Cases />;
  return <Hub />;
}

const usePacks = () => useLoad(() => db.list<Pack>('my_packs', { order: ['created_at', false] }));
const finishLabel = (p: Pack) => (p.tier === 'pro' ? 'Black' : ({ black: 'Black steel', silver: 'Brushed silver', colour: 'Colour-matched' } as Record<string, string>)[p.finish] || 'Steel');

function Hub() {
  const { me } = useApp();
  const { data, error, reload } = useLoad(async () => {
    const [packs, events] = await Promise.all([usePacksFetch(), db.list<PageEvent>('page_events', { order: ['created_at', false], limit: 5000 })]);
    return { packs, events };
  });
  if (!data) return error ? <ErrorNote error={error} retry={reload} /> : <Skeleton />;
  const pack = data.packs.find((p) => p.status === 'active') || data.packs[0];
  if (!pack) return <Empty title="No cards yet."><p className="small">Your pack appears here once it’s switched on.</p></Empty>;
  const n = (t: string) => data.events.filter((e) => e.type === t).length;
  const last = data.events.find((e) => e.type === 'page_view');
  const used = pack.opened / pack.size;
  const p = { name: me.name, title: me.title, org: me.org, city: me.city };
  return (
    <div className="screen">
      <div className="top">
        <p className="k">Your cards</p>
        <span className="live">LIVE</span>
      </div>
      <h1 className="h1">TSB {pack.tier === 'premium' ? 'Premium' : 'Pro'} · {finishLabel(pack)}</h1>
      <div style={{ margin: '20px 0 8px' }}><CardTwin tier={pack.tier} finish={pack.finish} layout={pack.layout} p={pack.printed?.name ? { ...pack.printed, org: pack.printed.org || p.org } : p} /></div>
      <p className="tiny" style={{ textAlign: 'center' }}>Tap the card to flip it</p>

      <div className="stats" style={{ marginTop: 22, paddingTop: 18, borderTop: '1px solid var(--rule)' }}>
        <div className="stat"><b><CountUp to={n('page_view')} /></b><span>Page visits</span></div>
        <div className="stat"><b><CountUp to={n('save_clicked')} /></b><span>Saved you</span></div>
        <div className="stat"><b><CountUp to={n('email_sent') + n('meeting_booked') + n('details_sent')} /></b><span>Got in touch</span></div>
      </div>
      {last && <p className="small" style={{ marginTop: 16, display: 'flex', gap: 8, alignItems: 'center' }}><Icon n="pin" s={16} />Last opened {ago(last.created_at)} ago{last.district ? ` · ${last.district}` : ''}</p>}

      <div className="tile" style={{ marginTop: 14 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', gap: 12 }}><b style={{ fontSize: 14 }}>Pack {String(data.packs.length).padStart(2, '0')} · {pack.size} cards</b><span className="small">{pack.opened} of {pack.size} opened</span></div>
        <div className="meter"><i style={{ width: `${Math.min(100, used * 100)}%` }} /></div>
      </div>

      <div className="tiles" style={{ marginTop: 8 }}>
        <Link className="act" to="/network/new"><Icon n="card" /><span><b>Log a card</b><small>Who, where and when</small></span></Link>
        <Link className="act" to="/card/page"><Icon n="edit" /><span><b>Your page</b><small>What people see</small></span></Link>
        <Link className="act" to="/card/insights"><Icon n="chart" /><span><b>Insights</b><small>Visits and where</small></span></Link>
        <Link className="act" to="/card/order"><Icon n="plus" /><span><b>Order more</b><small>{used >= 0.8 ? 'Your pack is nearly used' : `When the pack runs out`}</small></span></Link>
        {me.tier === 'pro'
          ? <Link className="act" to="/card/upgrade"><Icon n="up" /><span><b>Go Premium</b><small>Your brand, in metal</small></span></Link>
          : <Link className="act" to="/card/cases"><Icon n="box" /><span><b>Cases</b><small>Included and coming soon</small></span></Link>}
        <Link className="act" to="/card/orders"><Icon n="box" /><span><b>Orders</b><small>Delivery and proofs</small></span></Link>
      </div>
    </div>
  );
}
const usePacksFetch = () => db.list<Pack>('my_packs', { order: ['created_at', false] });

const SECTIONS: [string, string, string][] = [
  ['about', 'About', 'Your story in a paragraph'], ['services', 'Services', 'What people can hire you for'],
  ['portfolio', 'Portfolio', 'Work, press and case studies'], ['achievements', 'Achievements', 'Awards and recognition'],
  ['email', 'Email form', 'Arrives in your inbox and here'], ['book', 'Book a meeting', 'Google Meet or Zoom, your hours'],
];

/** E2: what the card opens. Saved here, live on every card at once. A live phone preview sits beside it (Preview tab on phones). */
function PageEditor() {
  const { me, toast, refreshMe } = useApp();
  const { data, error, reload } = useLoad(() => db.one<{ content: PageContent }>('pages', { owner: me.id }));
  const [c, setC] = useState<PageContent | null>(null);
  const [brand, setBrand] = useState<Brand | null>(() => (me.brand ? { ...me.brand } : null));
  const [view, setView] = useState<'edit' | 'preview'>('edit');
  const [full, setFull] = useState(false);
  const { busy, run } = useAction();
  const premium = me.tier === 'premium';
  useEffect(() => { if (data) setC({ ...{ bio: '', services: [], portfolio: [], achievements: [], links: {}, show: {} }, ...(data.content as Partial<PageContent>) } as PageContent); }, [data]);
  if (!c) return <><Bar title="Your page" />{error ? <ErrorNote error={error} retry={reload} /> : <Skeleton />}</>;
  const on = (k: string) => c.show[k] !== false;
  const set = (p: Partial<PageContent>) => setC({ ...c, ...p });
  const brandChanged = JSON.stringify(brand) !== JSON.stringify(me.brand ?? null);
  const save = () => run(async () => {
    await db.upsert('pages', { owner: me.id, content: c, updated_at: new Date().toISOString() });
    if (premium && brandChanged) { await db.update('profiles', { id: me.id }, { brand: brand && { ...brand, fg: onColour(hex(brand.bg) || BRAND_DEFAULT.bg) } }); await refreshMe(); }
    toast('Saved. Every card opens the new page.');
  });
  const owner: Owner = { name: me.name, title: me.title, org: me.org, city: me.city, tier: me.tier, hours: me.hours, brand: premium ? brand : null };
  const list = (k: 'services' | 'achievements', label: string) => (
    <Field label={label} hint="One per line.">
      <textarea className="input" style={{ minHeight: 90 }} value={c[k].join('\n')} onChange={(e) => set({ [k]: e.target.value.split('\n') } as Partial<PageContent>)} onBlur={() => set({ [k]: c[k].map((s) => s.trim()).filter(Boolean) } as Partial<PageContent>)} />
    </Field>
  );
  const upload = async (file?: File) => {
    if (!file) return;
    if (DEMO || !sb) return set({ photo: URL.createObjectURL(file) });
    const path = `${me.id}/photo-${Date.now()}.${file.name.split('.').pop() || 'jpg'}`;
    const { error: e } = await sb.storage.from('photos').upload(path, file, { upsert: true });
    if (e) return toast('The photo didn’t upload. Try a smaller one.');
    set({ photo: sb.storage.from('photos').getPublicUrl(path).data.publicUrl });
  };
  const head = premium && brand ? hex(brand.bg) || BRAND_DEFAULT.bg : '';
  return (
    <div className="screen pe" data-view={view}>
      <Bar title="Your page" right={<button className="bar__btn bar__btn--txt" onClick={save} disabled={busy}>{busy ? 'Saving' : 'Save'}</button>} />
      <div className="pe__tabs"><Seg value={view} onChange={setView} options={[['edit', 'Edit'], ['preview', 'Preview']]} /></div>
      <div className="pe__grid">
        <div className="pe__edit">
          <div className="tile tile--dark bk" style={{ display: 'flex', gap: 14, alignItems: 'center', ...(head ? { background: head, borderColor: head, color: onColour(head) } : {}) }}>
            <label style={{ width: 72, height: 72, flex: 'none', cursor: 'pointer', background: c.photo ? `center/cover url(${c.photo})` : 'rgba(255,255,255,.12)', filter: 'grayscale(1)', display: 'grid', placeItems: 'center' }}>
              {!c.photo && <Icon n="plus" />}<input type="file" accept="image/*" className="sr" onChange={(e) => upload(e.target.files?.[0])} /><span className="sr">Change photo</span>
            </label>
            <div style={{ minWidth: 0 }}>
              <p className="k" style={{ color: 'inherit', opacity: .65 }}>TSB {premium ? 'Premium' : 'Pro'} cardholder</p>
              <p className="h3" style={{ marginTop: 2 }}>{me.name}</p>
              <p className="tiny" style={{ color: 'inherit', opacity: .7, textTransform: 'uppercase', letterSpacing: '.08em' }}>{[me.title, me.org].filter(Boolean).join(' · ')}</p>
            </div>
          </div>
          <p className="tiny" style={{ marginTop: 8 }}>Name and title come from Me → Profile. Save contact, Email and Book sit at the top of your page.</p>

          <section className="sec">
            <div className="sec__h"><span className="k">Live on your page · opens from your cards</span></div>
            {SECTIONS.map(([k, t, s]) => (
              <div className="pill-row" key={k}>
                <span className="list__main"><span className="list__t">{t}</span><span className="list__s">{s}</span></span>
                <Switch on={on(k)} onChange={(v) => set({ show: { ...c.show, [k]: v } })} label={t} />
              </div>
            ))}
          </section>

          <section className="sec">
            <div className="sec__h"><span className="k">What it says</span></div>
            <div style={{ marginTop: 12 }}>
              <Field label="About"><textarea className="input" value={c.bio} onChange={(e) => set({ bio: e.target.value })} placeholder="I help businesses…" /></Field>
              {list('services', 'Services')}
              {list('achievements', 'Achievements')}
              <Field label="Portfolio" hint="One per line: title, then a link. e.g. The Shina Bello | https://…">
                <textarea className="input" style={{ minHeight: 90 }} value={c.portfolio.map((p) => (p.url ? `${p.title} | ${p.url}` : p.title)).join('\n')}
                  onChange={(e) => set({ portfolio: e.target.value.split('\n').map((l) => { const [title, url = ''] = l.split('|'); return { title: title.trim(), url: url.trim() }; }) })} />
              </Field>
            </div>
          </section>

          <section className="sec">
            <div className="sec__h"><span className="k">Buttons</span></div>
            <div style={{ marginTop: 12 }}>
              {([['whatsapp', 'WhatsApp number', 'tel'], ['phone', 'Phone for Call', 'tel'], ['linkedin', 'LinkedIn link', 'url'], ['website', 'Website', 'url']] as const).map(([k, l, t]) => (
                <Field key={k} label={l}><input className="input" type={t} value={c.links[k] || ''} onChange={(e) => set({ links: { ...c.links, [k]: e.target.value } })} /></Field>
              ))}
            </div>
          </section>

          <BrandEditor premium={premium} brand={brand} onChange={setBrand} />

          <div className="btns" style={{ marginTop: 24 }}>
            <button className="btn btn--block" onClick={() => setFull(true)}><Icon n="out" s={16} />Preview your page</button>
            <button className="btn btn--fill btn--block" onClick={save} disabled={busy}>{busy ? 'Saving…' : 'Save your page'}</button>
          </div>
          <p className="tiny" style={{ marginTop: 10 }}>Your page has no public address. People reach it only by scanning one of your cards. The preview is only for you.</p>
        </div>

        <aside className="pe__preview">
          <span className="k">Live preview</span>
          <PhonePreview owner={owner} content={c} siteUrl={WP_URL} onFull={() => setFull(true)} />
          <p className="tiny" style={{ marginTop: 10, textAlign: 'center' }}>What people see when they scan your card. It updates as you type; nothing you tap here is sent or counted. Save to put it live.</p>
        </aside>
      </div>
      {full && <FullPreview owner={owner} content={c} siteUrl={WP_URL} onClose={() => setFull(false)} />}
    </div>
  );
}

const COLOURS: [keyof typeof BRAND_DEFAULT, string, string][] = [
  ['bg', 'Primary', 'Top of the page and its buttons'],
  ['accent', 'Accent', 'Save contact button and highlights'],
  ['page', 'Background', 'Behind your story and services'],
];

/** Premium: their own colours and font on the scan page. Pro sees it locked. */
function BrandEditor({ premium, brand, onChange }: { premium: boolean; brand: Brand | null; onChange: (b: Brand | null) => void }) {
  const cur = { ...BRAND_DEFAULT, font: '', ...(brand || {}) };
  const put = (p: Partial<Brand>) => onChange({ bg: cur.bg, accent: cur.accent, page: cur.page, font: cur.font, ...p });
  useEffect(() => {
    // The font names, each in its own font: a few kilobytes from Google Fonts, only on this screen.
    const l = document.createElement('link');
    l.rel = 'stylesheet';
    l.href = fontHref(FONTS.map((f) => f.name), [...new Set(FONTS.map((f) => f.name).join('') + 'TSB default')].join(''));
    document.head.append(l);
    return () => l.remove();
  }, []);
  return (
    <section className="sec brand">
      <div className="sec__h"><span className="k">Your brand · Premium</span>{premium && brand && <button type="button" onClick={() => onChange(null)}>Use TSB black and gold</button>}</div>
      {!premium && (
        <div className="brand__lock">
          <Icon n="lock" s={18} />
          <span className="small" style={{ color: 'rgba(255,255,255,.75)' }}>Premium cardholders put their own colours and font on their page.</span>
          <Link to="/card/upgrade">Go Premium</Link>
        </div>
      )}
      <fieldset disabled={!premium}>
        {COLOURS.map(([k, label, hint]) => <ColourRow key={k} label={label} hint={hint} value={hex(cur[k]) || BRAND_DEFAULT[k]} onChange={(v) => put({ [k]: v })} />)}
        <p className="field" style={{ marginTop: 16 }}><span>Font</span></p>
        <div className="brand__fonts" role="group" aria-label="Font">
          <button type="button" className="chip" aria-pressed={!cur.font} onClick={() => put({ font: '' })}>TSB default<small>Clean and simple</small></button>
          {FONTS.map((f) => (
            <button type="button" key={f.name} className="chip" aria-pressed={cur.font === f.name} style={{ fontFamily: `'${f.name}', ${f.stack}` }} onClick={() => put({ font: f.name })}>
              {f.name}<small>{f.stack === 'serif' ? 'Serif' : 'Sans serif'}</small>
            </button>
          ))}
        </div>
        <p className="tiny" style={{ marginTop: 10 }}>Text colours adjust on their own so everything stays readable. Check the preview, then save.</p>
      </fieldset>
    </section>
  );
}

function ColourRow({ label, hint, value, onChange }: { label: string; hint: string; value: string; onChange: (v: string) => void }) {
  const [txt, setTxt] = useState(value);
  useEffect(() => setTxt(value), [value]);
  return (
    <div className="brand__row">
      <span className="brand__sw" style={{ background: value }}><input type="color" value={value.toLowerCase()} onChange={(e) => onChange(e.target.value.toUpperCase())} aria-label={`${label} colour`} /></span>
      <span className="list__main"><span className="list__t">{label}</span><span className="list__s">{hint}</span></span>
      <input className="input brand__hex" value={txt} maxLength={7} spellCheck={false} aria-label={`${label} colour code`}
        onChange={(e) => { const v = e.target.value.trim(); setTxt(v); const h = hex(v.startsWith('#') ? v : '#' + v); if (h) onChange(h); }}
        onBlur={() => setTxt(value)} />
    </div>
  );
}

function Insights() {
  const [range, setRange] = useState<'7' | '30' | 'all'>('7');
  const { data: events, error, reload } = useLoad(() => db.list<PageEvent>('page_events', { order: ['created_at', false], limit: 10000 }));
  const { data: packs } = usePacks();
  if (!events) return <><Bar title="Insights" />{error ? <ErrorNote error={error} retry={reload} /> : <Skeleton />}</>;
  const since = range === 'all' ? '' : new Date(Date.now() - Number(range) * 864e5).toISOString();
  const ev = events.filter((e) => e.created_at >= since);
  const views = ev.filter((e) => e.type === 'page_view');
  const by: Record<string, number> = {};
  views.forEach((v) => { const k = v.district || 'Elsewhere'; by[k] = (by[k] || 0) + 1; });
  const places = Object.entries(by).sort((a, b) => b[1] - a[1]);
  const top = places.slice(0, 4);
  const rest = places.slice(4).reduce((s, [, n]) => s + n, 0);
  const days = Array.from({ length: 7 }, (_, i) => { const d = new Date(Date.now() - (6 - i) * 864e5).toISOString().slice(0, 10); return { d, n: events.filter((e) => e.type === 'page_view' && e.created_at.startsWith(d)).length }; });
  const max = Math.max(1, ...days.map((d) => d.n));
  const n = (t: string) => ev.filter((e) => e.type === t).length;
  const opened = packs?.reduce((s, p) => s + p.opened, 0) || 0;
  const size = packs?.reduce((s, p) => s + p.size, 0) || 0;
  return (
    <div className="screen">
      <Bar title="Insights" />
      <Seg value={range} onChange={setRange} options={[['7', '7 days'], ['30', '30 days'], ['all', 'All time']]} />
      <p className="big" style={{ marginTop: 22 }}><CountUp to={views.length} /></p>
      <p className="small" style={{ marginTop: 8 }}>page visits{range === 'all' ? ' since your cards arrived' : ` in the last ${range} days`}, from {opened} of your {size} cards</p>
      <div className="bars" aria-hidden="true">{days.map((d, i) => <i key={d.d} className={d.n === max ? 'hi' : ''} style={{ height: `${(d.n / max) * 100}%`, animationDelay: `${i * 50}ms` }} />)}</div>
      <div className="bars__d" aria-hidden="true">{days.map((d) => <span key={d.d}>{weekday(d.d + 'T12:00:00Z')[0]}</span>)}</div>

      <section className="sec">
        <div className="sec__h"><span className="k">Where your cards were opened</span></div>
        {[...top, ...(rest ? [['Elsewhere', rest] as [string, number]] : [])].map(([k, v]) => (
          <div key={k} style={{ padding: '10px 0' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between' }}><span>{k}</span><b>{Math.round((v / Math.max(1, views.length)) * 100)}%</b></div>
            <div className="meter meter--gold"><i style={{ width: `${(v / Math.max(1, views.length)) * 100}%` }} /></div>
          </div>
        ))}
        {!views.length && <p className="small" style={{ padding: '12px 0' }}>No visits in this period yet.</p>}
        <p className="tiny" style={{ marginTop: 6 }}>Approximate, by district or city. Never an exact address.</p>
      </section>

      <section className="sec">
        <div className="sec__h"><span className="k">What they did on your page</span></div>
        <div className="tiles" style={{ marginTop: 12 }}>
          {([['save_clicked', 'Saved your contact'], ['details_sent', 'Sent their details back'], ['email_sent', 'Emailed you'], ['meeting_booked', 'Booked a meeting'], ['link_opened', 'Opened a link'], ['card_opened', 'Cards opened for the first time']] as const).map(([k, l]) => (
            <div key={k} className="tile"><b className="h2"><CountUp to={n(k)} /></b><p className="small">{l}</p></div>
          ))}
        </div>
        <p className="tiny" style={{ marginTop: 12 }}>Visitors stay anonymous until they reach out. TSB counts visits and saves; it never knows who.</p>
      </section>
    </div>
  );
}

function usePrices() {
  const [cat, setCat] = useState<Catalog | null | undefined>(undefined);
  useEffect(() => { catalog().then(setCat); }, []);
  return cat;
}

/** E4: a new pack opens once the current one runs out. Paid on tsbcard.ng (no in-app purchase for cards). */
function OrderMore() {
  const { me } = useApp();
  const nav = useNavigate();
  const { data: packs } = usePacks();
  const cat = usePrices();
  const { busy, err, run } = useAction();
  const pack = packs?.[0];
  if (!pack || cat === undefined) return <><Bar title="Order more" /><Skeleton /></>;
  const t = cat?.tiers[pack.tier];
  const days = t?.delivery_days;
  const order = () => run(async () => { const r = await server<{ url: string }>('me', { a: 'order', kind: 'reorder' }); openExternal(r.url); });
  return (
    <div className="screen">
      <Bar title="Order more" />
      <div style={{ maxWidth: 340, margin: '8px auto 20px', filter: 'drop-shadow(10px 10px 0 rgba(255,255,255,.05))' }}><CardFace tier={pack.tier} finish={pack.finish} p={pack.printed?.name ? pack.printed : me} /></div>
      <div className="tile">
        <div style={{ display: 'flex', justifyContent: 'space-between', gap: 10 }}><b style={{ fontSize: 14 }}>TSB {pack.tier === 'premium' ? 'Premium' : 'Pro'} · {pack.size} cards</b><span className="small">{pack.activated_at ? `Since ${dayMonth(pack.activated_at)}` : ''}</span></div>
        <div className="meter"><i style={{ width: `${(pack.opened / pack.size) * 100}%` }} /></div>
        <p className="small" style={{ marginTop: 10 }}>{pack.opened} of your {pack.size} cards have been opened at least once. Some people never scan, so you may have fewer left.</p>
      </div>
      <h2 className="h2" style={{ marginTop: 24 }}>Have you handed out your last card?</h2>
      <p className="lede" style={{ marginTop: 8 }}>TSB Card is a complimentary card, not an ID, so there’s nothing to replace. A new pack opens on the same page.</p>
      <div className="btns" style={{ marginTop: 20 }}>
        <button className="btn btn--fill btn--block btn--between" onClick={order} disabled={busy || !t}>
          <span>{busy ? 'Opening checkout…' : `Yes, order ${t?.pack_size ?? pack.size} more`}</span><span>{t ? naira(t.reorder_price) : ''}</span>
        </button>
        <button className="btn btn--block" onClick={() => nav('/card')}>Not yet</button>
      </div>
      {!t && <p className="err">Prices are unavailable right now. Please try again shortly.</p>}
      {err && <p className="err">{err}</p>}
      <p className="tiny" style={{ marginTop: 16 }}>Prints with the same details: {[pack.printed.name, pack.printed.title, pack.printed.org].filter(Boolean).join(' · ')}. To change them, message us on WhatsApp before you order.{days ? ` Arrives in ${days[0]}–${days[1]} days.` : ''} You pay on tsbcard.ng with Paystack.</p>
    </div>
  );
}

/** F1: Pro → Premium. The Pro credit comes off the price. */
function Upgrade() {
  const { me } = useApp();
  const cat = usePrices();
  const { busy, err, run } = useAction();
  if (cat === undefined) return <><Bar title="Upgrade" /><Skeleton /></>;
  if (me.tier === 'premium') return <><Bar title="Upgrade" /><Empty title="You’re on Premium." /></>;
  const days = cat?.tiers.premium.delivery_days;
  const perks = [
    `${cat?.tiers.premium.pack_size ?? 25} stainless-steel cards in your brand, with a magnetic case`,
    'Your page in your own colours and font',
    'A Premium badge by your name in Community, even when you post anonymously',
    'Save and bookmark Community posts',
    'Business news with no ads',
    'Your own mailbox and domain for email in the app',
    '1,000 coins when your Premium cards are switched on',
  ];
  return (
    <div className="screen">
      <Bar title="Upgrade" />
      <div style={{ maxWidth: 340, margin: '8px auto 24px', transform: 'rotate(-5deg)' }}><CardFace tier="premium" finish="colour" p={{ ...me, org: me.org || 'Your brand' }} /></div>
      <p className="k">TSB Premium</p>
      <h1 className="h1" style={{ marginTop: 6 }}>Your brand, in <span className="bracket">metal.</span></h1>
      <p className="lede" style={{ marginTop: 10 }}>Stainless-steel cards designed around your own logo, fonts and colours, and a page that matches them. Your Pro cards keep working.</p>
      <ul className="list" style={{ marginTop: 16 }}>{perks.map((p) => <li key={p}><Check on onChange={() => {}} label="" /><span className="list__main">{p}</span></li>)}</ul>
      <button className="btn btn--fill btn--block btn--between" style={{ marginTop: 20 }} disabled={busy || !cat} onClick={() => run(async () => { const r = await server<{ url: string }>('me', { a: 'order', kind: 'upgrade' }); openExternal(r.url); })}>
        <span>{busy ? 'Opening checkout…' : 'Upgrade to Premium'}</span><span>{cat ? naira(cat.upgrade.price) : ''}</span>
      </button>
      {err && <p className="err">{err}</p>}
      {cat && <p className="tiny" style={{ marginTop: 12 }}>{naira(cat.tiers.premium.price)} less your {naira(cat.upgrade.credit)} Pro credit. Paid once on tsbcard.ng. After you pay, you send your brand details; we send a proof on WhatsApp within 2 working days. Delivery {days?.[0]}–{days?.[1]} days after you approve.</p>}
    </div>
  );
}

const FLOW = [['ordered', 'Order placed'], ['proof', 'Proof on WhatsApp'], ['approved', 'Approved'], ['printing', 'Printing'], ['shipped', 'On its way'], ['delivered', 'Delivered'], ['active', 'Switched on']] as const;

/** F3: orders and the proof tracker. */
function Orders() {
  const { data, error, reload } = usePacks();
  if (!data) return <><Bar title="Orders" />{error ? <ErrorNote error={error} retry={reload} /> : <Skeleton />}</>;
  return (
    <div className="screen">
      <Bar title="Orders" />
      {data.map((p) => {
        const steps = FLOW.filter(([k]) => p.tier === 'premium' || !['proof', 'approved'].includes(k));
        const at = steps.findIndex(([k]) => k === p.status);
        return (
          <section key={p.id} style={{ marginBottom: 28 }}>
            <p className="k">Order {p.woo_order ? `TSB-${p.woo_order}` : ''}</p>
            <h2 className="h2" style={{ marginTop: 4 }}>TSB {p.tier === 'premium' ? 'Premium' : 'Pro'} · {p.size} cards</h2>
            <p className="small">Ordered {dayMonth(p.created_at)} · {finishLabel(p)}</p>
            <ol className="steps tile" style={{ marginTop: 14, paddingBottom: 2 }}>
              {steps.map(([k, l], i) => <li key={k} className={i < at ? 'on' : i === at ? 'on now' : ''}><span><b style={{ fontWeight: i <= at ? 600 : 400, color: i <= at ? undefined : 'var(--sub)' }}>{l}</b>{k === 'proof' && i === at && <span className="small" style={{ display: 'block' }}>Reply APPROVE on WhatsApp to print, or tell us what to change.</span>}</span></li>)}
            </ol>
            {p.status === 'proof' && <a className="btn btn--fill btn--block" style={{ marginTop: 10 }} href={`https://wa.me/${WHATSAPP.replace(/\D/g, '')}`} target="_blank" rel="noreferrer"><Icon n="wa" />Open WhatsApp</a>}
          </section>
        );
      })}
      {!data.length && <Empty title="No orders yet." />}
      <p className="tiny">Questions about delivery? <a className="u" href={`https://wa.me/${WHATSAPP.replace(/\D/g, '')}`}>Message us on WhatsApp</a>.</p>
    </div>
  );
}

/** E5: the case in the box, other styles coming soon. */
function Cases() {
  const { me, toast } = useApp();
  const [asked, setAsked] = useState(() => { try { return localStorage.getItem('tsb-case-notify') === '1'; } catch { return false; } });
  return (
    <div className="screen">
      <Bar title="Cases" />
      <div className="tile"><p className="k k--gold">Included</p><p className="h3" style={{ marginTop: 6 }}>{me.tier === 'premium' ? 'Magnetic case + ring' : 'Classic case'}</p><p className="small">{me.tier === 'premium' ? 'Black, magnetic, with a ring for phones without magnets.' : 'Black, holds the full pack, flip-top with the TSB mark.'}</p></div>
      <div className="tile" style={{ marginTop: 8 }}>
        <p className="k">Coming soon</p><p className="h3" style={{ marginTop: 6 }}>Gold and silver cases</p><p className="small">Other styles and colours. We’ll tell you when they’re ready.</p>
        <button className="btn btn--sm" style={{ marginTop: 12 }} disabled={asked} onClick={async () => { await db.insert('notifications', { kind: 'cases', text: 'We’ll tell you when new cases are ready.' }).catch(() => {}); try { localStorage.setItem('tsb-case-notify', '1'); } catch { /* */ } setAsked(true); toast('We’ll let you know.'); }}>{asked ? 'We’ll let you know' : 'Notify me'}</button>
      </div>
      <p className="tiny" style={{ marginTop: 12 }}>Hi {firstName(me.name)}, cases are not sold separately yet.</p>
    </div>
  );
}
