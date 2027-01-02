// Pages for people without the app. /n/<token>: an article a cardholder shared. /s/<id>: a business story video.
// Anyone can read or watch; the discussion is for cardholders.
import type { VercelRequest, VercelResponse } from '@vercel/node';
import { db, env, handle, esc } from '../server/lib.js';
import { notFound } from '../server/page.js';
import { wpPost } from '../server/wp.js';

/** /s/<id>: watch one published video. */
async function video(id: number, res: VercelResponse) {
  const { data: v } = Number.isSafeInteger(id) && id > 0
    ? await db().from('content').select('id, title, summary, image_url, video_url').eq('id', id).eq('kind', 'video').eq('published', true).neq('video_url', '').maybeSingle() : { data: null };
  if (!v) return void res.status(404).send(notFound(env.wpUrl));
  res.setHeader('Cache-Control', 'public, s-maxage=300');
  const cover = v.image_url ? esc(v.image_url) : '';
  res.status(200).send(`<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${esc(v.title)} · TSB Business stories</title><meta name="description" content="${esc(v.summary.slice(0, 180))}"><meta name="theme-color" content="#0D0E11">
<meta property="og:type" content="video.other"><meta property="og:title" content="${esc(v.title)}"><meta property="og:description" content="${esc(v.summary.slice(0, 180))}">
<meta property="og:url" content="${esc(`${env.appUrl}/s/${v.id}`)}">${cover ? `<meta property="og:image" content="${cover}">` : ''}<meta property="og:video" content="${esc(v.video_url)}"><meta name="twitter:card" content="summary_large_image">
<style>
body{margin:0;background:#0D0E11;color:#fff;font:400 16px/1.55 'Instrument Sans',system-ui,-apple-system,'Segoe UI',sans-serif;-webkit-font-smoothing:antialiased}
main{max-width:440px;margin:0 auto;padding:0 0 40px}
video{display:block;width:100%;aspect-ratio:9/16;max-height:78vh;background:#000;object-fit:contain}
.in{padding:18px 20px 0}
.k{margin:0;font-size:11px;font-weight:600;letter-spacing:.14em;text-transform:uppercase;color:#D8B76A}
h1{font-size:28px;line-height:1.08;letter-spacing:-.035em;margin:8px 0 10px}
p{margin:0 0 18px;color:rgba(255,255,255,.78)}
.btn{display:flex;align-items:center;justify-content:center;min-height:50px;padding:0 18px;font-weight:600;font-size:15px;text-decoration:none;color:#fff;border:1.5px solid rgba(255,255,255,.4);margin-top:10px}
.btn--f{background:#fff;color:#111;border-color:#fff}
</style></head><body><main>
<video src="${esc(v.video_url)}"${cover ? ` poster="${cover}"` : ''} controls playsinline preload="metadata"></video>
<div class="in"><p class="k">TSB Business stories</p><h1>${esc(v.title)}</h1><p>${esc(v.summary)}</p>
<a class="btn btn--f" href="${esc(env.wpUrl)}/?utm_source=story-video#cards">Get a TSB Card</a>
<a class="btn" href="${esc(env.appUrl)}/discover/stories/${v.id}">I have a card · open in the app</a></div>
</main></body></html>`);
}

export default handle(async (req: VercelRequest, res: VercelResponse) => {
  if (req.query.v) {
    res.setHeader('Content-Type', 'text/html; charset=utf-8');
    return video(Number(req.query.v), res);
  }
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
});
