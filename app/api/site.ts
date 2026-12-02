// Read-only things from tsbcard.ng: prices (the catalog set in Settings → TSB Card), posts for
// Business news and The Corner, QR codes as SVG (used by the website's scan-to-sign-in), and
// shared stories (tsbcard.ng/n/<token>, rewritten here as ?a=story so the app stays within Vercel's 12 functions).
import type { VercelRequest, VercelResponse } from '@vercel/node';
import QRCode from 'qrcode';
import { db, env, esc, handle, HttpError } from '../server/lib.js';
import { notFound } from '../server/page.js';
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

  if (a === 'story') return story(req, res);

  throw new HttpError(400, 'Unknown action');
});

/** A business story a cardholder shared. Anyone can read it; the discussion is for cardholders. */
async function story(req: VercelRequest, res: VercelResponse) {
  const token = String(req.query.t || '');
  res.setHeader('Content-Type', 'text/html; charset=utf-8');
  const { data: share } = /^[A-Za-z0-9]{6,16}$/.test(token) ? await db().from('shares').select('post_id, sharer').eq('token', token).maybeSingle() : { data: null };
  const post = share && (await wpPost(share.post_id));
  if (!share || !post) return void res.status(404).send(notFound(env.wpUrl));
  const { data: by } = await db().from('profiles').select('name, tier, org').eq('id', share.sharer).single();
  res.setHeader('Cache-Control', 'public, s-maxage=600');
  const url = `${env.wpUrl}/n/${token}`;
  const byline = by ? `${esc(by.name)} shared this with you · ${by.tier === 'premium' ? 'Premium' : 'Pro'} cardholder${by.org ? ` · ${esc(by.org)}` : ''}` : 'Shared with you';
  res.status(200).send(`<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${esc(post.title)}</title><meta name="description" content="${esc(post.excerpt.slice(0, 180))}">
<meta property="og:type" content="article"><meta property="og:title" content="${esc(post.title)}"><meta property="og:description" content="${esc(post.excerpt.slice(0, 180))}">
<meta property="og:url" content="${esc(url)}">${post.image ? `<meta property="og:image" content="${esc(post.image)}">` : ''}<meta name="twitter:card" content="summary_large_image">
<style>
body{margin:0;background:#fff;color:#111;font:400 18px/1.65 system-ui,-apple-system,'Segoe UI',sans-serif;-webkit-font-smoothing:antialiased}
.by{background:#0D0E11;color:#fff;padding:14px 20px;font-size:14px}.by b{color:#D8B76A;font-weight:600}
main{max-width:680px;margin:0 auto;padding:28px 20px 40px}
.k{font-size:12px;font-weight:600;letter-spacing:.14em;text-transform:uppercase;color:#6B6E73}
h1{font:700 clamp(30px,6vw,44px)/1.05 'Instrument Sans',system-ui,sans-serif;letter-spacing:-.035em;margin:10px 0 16px}
img{max-width:100%;height:auto}figure{margin:0}.art img{display:block;width:100%;margin:0 0 20px}
.gate{background:#F6F6F3;padding:20px;margin:32px 0 0}
.gate p{margin:0 0 14px;font-size:16px}
.btn{display:flex;align-items:center;justify-content:center;min-height:50px;padding:12px 18px;font:600 15px/1.2 system-ui,sans-serif;text-decoration:none;border:1.5px solid #111;margin-top:10px}
.btn--d{background:#111;color:#fff}
</style></head><body>
<div class="by"><b>${byline}</b></div>
<main><p class="k">${esc(post.category)} · ${post.minutes} min · ${new Date(post.date).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' })}</p>
<h1>${esc(post.title)}</h1>
${post.image ? `<div class="art"><img src="${esc(post.image)}" alt=""></div>` : ''}
<article>${post.html || ''}</article>
<div class="gate"><p><b>Cardholders are discussing this in the TSB App.</b> Joining the conversation takes a TSB Card.</p>
<a class="btn btn--d" href="${esc(env.wpUrl)}/?utm_source=story#cards">Get a TSB Card</a>
<a class="btn" href="${esc(env.appUrl)}/discover/news/${post.id}">I have a card · open in the app</a></div>
</main></body></html>`);
}

