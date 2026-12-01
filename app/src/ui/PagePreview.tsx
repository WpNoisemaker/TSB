// Live preview of the scan page inside a phone. Renders the real page (server/page.ts) in preview mode:
// nothing is sent or counted, and links stay put. Two frames swap so typing doesn't flash.
import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { renderPage, onColour, hex, BRAND_DEFAULT, type Owner, type PageContent } from '../../server/page';
import { Icon } from './kit';

const W = 390, H = 844, STATUS = 47; // iPhone 14/15 points; the status bar sits above the page like Safari's

export function usePageHtml(owner: Owner, content: PageContent, siteUrl: string, scroll: { current: number }) {
  const key = JSON.stringify([owner, content]);
  const [html, setHtml] = useState(() => renderPage(owner, content, 'preview', siteUrl, { preview: true }));
  useEffect(() => {
    const t = setTimeout(() => setHtml(renderPage(owner, content, 'preview', siteUrl, { preview: true, scroll: scroll.current })), 120);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, siteUrl]);
  return html;
}

export function PhonePreview({ owner, content, siteUrl, onFull }: { owner: Owner; content: PageContent; siteUrl: string; onFull: () => void }) {
  const scroll = useRef(0);
  const html = usePageHtml(owner, content, siteUrl, scroll);
  const [docs, setDocs] = useState<[string, string]>([html, '']);
  const [front, setFront] = useState(0);
  const frames = [useRef<HTMLIFrameElement>(null), useRef<HTMLIFrameElement>(null)];
  const screen = useRef<HTMLDivElement>(null);
  const [s, setS] = useState(0.78);

  // A new render goes into the hidden frame; it comes to the front once loaded.
  useEffect(() => {
    if (html === docs[front]) return;
    const back = 1 - front;
    setDocs((d) => { const n: [string, string] = [...d]; n[back] = html; return n; });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [html]);

  useEffect(() => {
    const on = (e: MessageEvent) => {
      if (typeof e.data?.tsbScroll === 'number' && frames.some((f) => f.current?.contentWindow === e.source)) scroll.current = e.data.tsbScroll;
    };
    addEventListener('message', on);
    return () => removeEventListener('message', on);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const el = screen.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setS(el.clientWidth / W));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const premium = owner.tier === 'premium' && owner.brand;
  const bar = premium ? hex(owner.brand?.bg) || BRAND_DEFAULT.bg : BRAND_DEFAULT.bg;
  return (
    <div className="phone-wrap">
      <div className="phone" aria-label="Live preview of your page on a phone">
        <div className="phone__screen" ref={screen} style={{ ['--s' as string]: s }}>
          <div className="phone__status" style={{ background: bar, color: onColour(bar) }} aria-hidden="true">
            <b>9:41</b><span className="phone__island" /><span className="phone__sig"><i /><i /><i /><i /></span>
          </div>
          {docs.map((d, i) => (
            <iframe
              key={i} ref={frames[i]} title={i === front ? 'Your page, as people see it' : ''} aria-hidden={i !== front}
              sandbox="allow-scripts allow-forms" srcDoc={d} tabIndex={i === front ? 0 : -1}
              className={i === front ? 'on' : ''}
              style={{ width: W, height: H - STATUS }}
              onLoad={() => { if (i !== front && d) setFront(i); }}
            />
          ))}
        </div>
      </div>
      <button type="button" className="btn btn--sm" style={{ marginTop: 16 }} onClick={onFull}><Icon n="out" s={16} />Open full preview</button>
    </div>
  );
}

/** Full-window preview, private to the app. Esc or Close shuts it. */
export function FullPreview({ owner, content, siteUrl, onClose }: { owner: Owner; content: PageContent; siteUrl: string; onClose: () => void }) {
  const html = renderPage(owner, content, 'preview', siteUrl, { preview: true });
  useEffect(() => {
    const k = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    addEventListener('keydown', k);
    document.body.style.overflow = 'hidden';
    return () => { removeEventListener('keydown', k); document.body.style.overflow = ''; };
  }, [onClose]);
  return createPortal(
    <div className="fullprev" role="dialog" aria-modal="true" aria-label="Full preview of your page">
      <div className="fullprev__bar">
        <span className="k k--gold">Preview · only you can see this</span>
        <button type="button" className="btn btn--sm" onClick={onClose} autoFocus><Icon n="close" s={16} />Close</button>
      </div>
      <iframe title="Your page, full size" sandbox="allow-scripts allow-forms" srcDoc={html} />
    </div>,
    document.body,
  );
}
