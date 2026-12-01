import { useMemo, useState } from 'react';
import type { Tier } from '../lib/types';
import { initials } from '../lib/format';

type P = { name?: string; title?: string; org?: string; city?: string };

/** A QR-looking pattern. Decorative: the real codes are printed, one per card, and never shown in the app. */
function Qr() {
  const d = useMemo(() => {
    let seed = 214, out = '';
    for (let y = 0; y < 25; y++) for (let x = 0; x < 25; x++) {
      const finder = (x < 8 && y < 8) || (x > 16 && y < 8) || (x < 8 && y > 16);
      seed = (seed * 1103515245 + 12345) & 0x7fffffff;
      if (!finder && (seed >> 16) % 100 < 48) out += `M${x} ${y}h1v1h-1z`;
    }
    return out;
  }, []);
  const fin = (x: number, y: number) => <g key={`${x}${y}`}><path d={`M${x} ${y}h7v7h-7zM${x + 1} ${y + 1}v5h5v-5z`} fillRule="evenodd" /><rect x={x + 2} y={y + 2} width="3" height="3" /></g>;
  return <svg className="card__qr" viewBox="-2 -2 29 29" shapeRendering="crispEdges">{fin(0, 0)}{fin(18, 0)}{fin(0, 18)}<path d={d} /></svg>;
}

export function CardFace({ tier, finish = 'black', layout = 'horizontal', p, back = false, no = '000214' }: { tier: Tier; finish?: string; layout?: string; p: P; back?: boolean; no?: string }) {
  const name = p.name || 'Your name';
  const sb = tier === 'premium' && /shina bello/i.test(p.org || '');
  const cls = `card card--${tier} card--${finish} card--${layout} card--${back ? 'back' : 'front'}${sb ? ' card--sb' : ''}`;
  if (sb) {
    return back ? (
      <div className={cls} aria-hidden="true">
        <span className="sb__name">{name}</span><span className="sb__role">{p.title}</span>
        <span className="sb__tag">Think Digital, think Shina.</span>
        <span className="sb__scan"><i /><Qr /><small>Scan to save my details</small></span>
        <span className="sb__no">TSB Premium · Nº {no}</span>
      </div>
    ) : (
      <div className={cls} aria-hidden="true">
        <span className="sb__eyebrow">{p.title}</span><span className="sb__city">{p.city} · Worldwide</span>
        <span className="sb__logo"><i /><small>The</small><b>Shina<br />Bello</b></span>
        <span className="sb__tag">Think Digital, think Shina.</span>
      </div>
    );
  }
  return back ? (
    <div className={cls} aria-hidden="true">
      <span className="card__org-sm">{p.org}</span>
      <span className="card__line">Save my details, see my work, send me a message.</span>
      <span className="card__lockup"><span className="card__lk-pro"><small>TSB</small>PRO<i /></span><span className="card__lk-prem">TSB <em>PREMIUM</em><i /></span></span>
      <span className="card__scan"><small>Scan here to contact me</small><Qr /><small className="card__no">Nº {no}</small></span>
    </div>
  ) : (
    <div className={cls} aria-hidden="true">
      <span className="card__top"><span className="card__mark">{initials(p.org || name)}</span><span className="card__org">{p.org}</span><span className="card__city">{p.city}</span></span>
      <span className="card__ini">{initials(name)}</span>
      <span className="card__bottom"><span className="card__name">{name}</span><span className="card__role">{p.title}</span></span>
    </div>
  );
}

/** The card twin: tap to flip (800 ms). */
export function CardTwin(props: { tier: Tier; finish?: string; layout?: string; p: P; startBack?: boolean }) {
  const [back, setBack] = useState(!!props.startBack);
  return (
    <button type="button" className={`twin${back ? ' twin--flipped' : ''}`} onClick={() => setBack(!back)} aria-label={`Your TSB ${props.tier === 'premium' ? 'Premium' : 'Pro'} card. Tap to flip.`}>
      <div className="twin__in">
        <CardFace {...props} />
        <CardFace {...props} back />
      </div>
    </button>
  );
}
