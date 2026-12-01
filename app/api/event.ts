// app.tsbcard.ng/e/<token>: an event invite. Guests answer yes, no or maybe; the host sees the list in the app.
import type { VercelRequest, VercelResponse } from '@vercel/node';
import { db, env, handle, HttpError, esc, clean, isEmail, throttle, notify } from '../server/lib.js';
import { notFound } from '../server/page.js';

export default handle(async (req: VercelRequest, res: VercelResponse) => {
  const token = String(req.query.t || '');
  const { data: ev } = /^[a-f0-9]{32}$/.test(token) ? await db().from('events').select('id, owner, title, starts_at, place, details').eq('token', token).maybeSingle() : { data: null };

  if (req.method === 'POST') {
    if (!ev) throw new HttpError(404, 'This invite is no longer open.');
    await throttle(req, 'rsvp:' + token, 6, 60);
    const b = (req.body || {}) as Record<string, string>;
    const name = clean(b.name, 80), email = clean(b.email, 120), answer = ['yes', 'no', 'maybe'].includes(b.answer) ? b.answer : '';
    if (!name || !answer || (email && !isEmail(email))) throw new HttpError(400, 'Add your name and pick an answer.');
    await db().from('rsvps').insert({ event_id: ev.id, owner: ev.owner, name, email, answer });
    await notify(ev.owner, 'rsvp', `${name} answered ${answer === 'yes' ? 'yes' : answer === 'no' ? 'no' : 'maybe'} to ${ev.title}.`, `/events/${ev.id}`);
    return { ok: true };
  }

  res.setHeader('Content-Type', 'text/html; charset=utf-8');
  res.setHeader('X-Robots-Tag', 'noindex');
  res.setHeader('Cache-Control', 'no-store');
  if (!ev) return void res.status(404).send(notFound(env.wpUrl));
  const { data: host } = await db().from('profiles').select('name, org').eq('id', ev.owner).single();
  const when = new Intl.DateTimeFormat('en-GB', { timeZone: 'Africa/Lagos', weekday: 'long', day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' }).format(new Date(ev.starts_at));
  res.status(200).send(`<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex">
<title>${esc(ev.title)}</title><meta property="og:title" content="${esc(ev.title)}"><meta property="og:description" content="${esc(when)}${ev.place ? ' · ' + esc(ev.place) : ''}">
<style>
body{margin:0;background:#0D0E11;color:#fff;font:400 16px/1.55 system-ui,-apple-system,'Segoe UI',sans-serif;-webkit-font-smoothing:antialiased}
main{max-width:520px;margin:0 auto;padding:40px 20px}
.k{font-size:12px;font-weight:600;letter-spacing:.14em;text-transform:uppercase;color:#D8B76A;margin:0}
h1{font:700 clamp(30px,8vw,40px)/1.05 'Instrument Sans',system-ui,sans-serif;letter-spacing:-.03em;margin:10px 0 14px}
.m{color:#B9BBBF;margin:0 0 4px}.d{margin:18px 0 0;white-space:pre-wrap}
form{background:#fff;color:#111;padding:20px;margin-top:28px;display:grid;gap:12px}
label{display:grid;gap:6px;font-size:13px;font-weight:600}
input{font:inherit;padding:12px;border:1.5px solid #D9D9D4;border-radius:0}
.a{display:grid;grid-template-columns:repeat(3,1fr);gap:8px}.a label{display:block}
.a input{position:absolute;opacity:0}.a span{display:flex;justify-content:center;padding:12px;border:1.5px solid #111;font-weight:600;cursor:pointer}
.a input:checked+span{background:#111;color:#fff}.a input:focus-visible+span{outline:2px solid #D8B76A}
button{font:600 15px system-ui,sans-serif;min-height:50px;background:#111;color:#fff;border:0;cursor:pointer}
.ok,.err{margin:0;font-size:14px}.err{color:#B3261E}
</style></head><body><main>
<p class="k">You’re invited</p><h1>${esc(ev.title)}</h1>
<p class="m">${esc(when)} (West Africa Time)</p>${ev.place ? `<p class="m">${esc(ev.place)}</p>` : ''}
<p class="m">Hosted by ${esc(host?.name || '')}${host?.org ? `, ${esc(host.org)}` : ''}</p>
${ev.details ? `<p class="d">${esc(ev.details)}</p>` : ''}
<form id="f"><label>Your name<input name="name" required maxlength="80" autocomplete="name"></label>
<label>Email (optional, for updates)<input name="email" type="email" maxlength="120" autocomplete="email"></label>
<div class="a" role="radiogroup" aria-label="Your answer"><label><input type="radio" name="answer" value="yes" required><span>Going</span></label><label><input type="radio" name="answer" value="maybe"><span>Maybe</span></label><label><input type="radio" name="answer" value="no"><span>Can’t go</span></label></div>
<button>Send my answer</button><p class="err" hidden></p></form>
</main><script>
const f=document.getElementById('f');f.addEventListener('submit',async e=>{e.preventDefault();const b=f.querySelector('button'),er=f.querySelector('.err');b.disabled=true;er.hidden=true;
const r=await fetch(location.pathname.replace('/e/','/api/event?t='),{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(Object.fromEntries(new FormData(f)))});
const d=await r.json().catch(()=>({}));if(r.ok){f.innerHTML='<p class="ok"><b>Thanks, your answer is in.</b> The host will see it in their TSB App.</p>'}else{er.textContent=d.error||'Please try again.';er.hidden=false;b.disabled=false}});
</script></body></html>`);
});
