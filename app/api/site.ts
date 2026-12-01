// Read-only things from tsbcard.ng: prices (the catalog set in Settings → TSB Card), posts for
// Business news and The Corner, and QR codes as SVG (used by the website's scan-to-sign-in).
import type { VercelRequest, VercelResponse } from '@vercel/node';
import QRCode from 'qrcode';
import { env, handle, HttpError } from '../server/lib.js';
import { mapPost, wpPost, type WpPost } from '../server/wp.js';

export default handle(async (req: VercelRequest, res: VercelResponse) => {
  const a = String(req.query.a || '');

  if (a === 'catalog') {
    const r = await fetch(`${env.wpUrl}/wp-json/tsb/v1/catalog`);
    if (!r.ok) throw new HttpError(503, 'Prices are unavailable right now.');
    res.setHeader('Cache-Control', 'public, s-maxage=300, stale-while-revalidate=3600');
    return r.json();
  }

  if (a === 'posts') {
    const r = await fetch(`${env.wpUrl}/wp-json/wp/v2/posts?per_page=20&_embed=1`);
    if (!r.ok) throw new HttpError(503, 'News is unavailable right now.');
    res.setHeader('Cache-Control', 'public, s-maxage=300, stale-while-revalidate=3600');
    return ((await r.json()) as WpPost[]).map((p) => mapPost(p));
  }

  if (a === 'post') {
    const p = await wpPost(Number(req.query.id));
    if (!p) throw new HttpError(404, 'Story not found');
    res.setHeader('Cache-Control', 'public, s-maxage=300');
    return p;
  }

  if (a === 'qr') {
    const d = String(req.query.d || '');
    if (!d.startsWith(env.appUrl + '/')) throw new HttpError(400, 'Only app links');
    const svg = await QRCode.toString(d, { type: 'svg', margin: 1, color: { dark: '#111111', light: '#ffffff' } });
    res.setHeader('Content-Type', 'image/svg+xml');
    res.setHeader('Cache-Control', 'public, max-age=120');
    return void res.status(200).send(svg);
  }

  throw new HttpError(400, 'Unknown action');
});
