// The card page people see when they scan a card. Server-rendered, no cookies, no third-party scripts.
// Pure (no Node or database imports): the app also renders it, in preview mode, for the live phone preview on Card → Your page.

const esc = (s: unknown) =>
  String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);

export type Brand = { bg?: string; fg?: string; accent?: string; page?: string; font?: string };

/** Fonts a Premium cardholder can pick for their page. All on Google Fonts with 400, 600 and 700. */
export const FONTS: { name: string; stack: string }[] = [
  { name: 'Inter', stack: 'sans-serif' },
  { name: 'Manrope', stack: 'sans-serif' },
  { name: 'DM Sans', stack: 'sans-serif' },
  { name: 'Space Grotesk', stack: 'sans-serif' },
  { name: 'Montserrat', stack: 'sans-serif' },
  { name: 'Sora', stack: 'sans-serif' },
  { name: 'Playfair Display', stack: 'serif' },
  { name: 'Lora', stack: 'serif' },
];
export const fontHref = (names: string[], text?: string) =>
  `https://fonts.googleapis.com/css2?${names.map((n) => `family=${n.replace(/ /g, '+')}:wght@400;600;700`).join('&')}&display=swap${text ? `&text=${encodeURIComponent(text)}` : ''}`;

export const BRAND_DEFAULT = { bg: '#0D0E11', accent: '#D8B76A', page: '#FFFFFF' };
export const hex = (s?: string) => (s && /^#[0-9a-f]{6}$/i.test(s) ? s.toUpperCase() : '');
/** Black or white, whichever reads better on this colour. */
export function onColour(h: string) {
  const v = [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255).map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
  const L = 0.2126 * v[0] + 0.7152 * v[1] + 0.0722 * v[2];
  return L > 0.179 ? '#111111' : '#FFFFFF';
}

export type PageContent = {
  bio?: string;
  photo?: string;
  services?: string[];
  portfolio?: { title: string; url: string }[];
  achievements?: string[];
  links?: { whatsapp?: string; phone?: string; linkedin?: string; website?: string };
  show?: Record<string, boolean>;
};

export type Owner = {
  name: string; title: string; org: string; city: string; tier: 'pro' | 'premium';
  brand?: Brand | null;
  hours?: { lengths?: number[]; platforms?: string[] } | null;
};

const first = (n: string) => n.split(' ')[0] || n;

const ICON: Record<string, string> = {
  save: '<path d="M12 3v12m0 0-4-4m4 4 4-4M5 21h14"/>',
  mail: '<rect x="3" y="5" width="18" height="14" rx="1"/><path d="m3 7 9 6 9-6"/>',
  cal: '<rect x="3" y="5" width="18" height="16" rx="1"/><path d="M3 10h18M8 3v4M16 3v4"/>',
  wa: '<path d="M4 20l1.3-4A8 8 0 1 1 8 19z"/>',
  phone: '<path d="M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2"/>',
  link: '<path d="M10 14a5 5 0 0 0 7 0l3-3a5 5 0 0 0-7-7l-1 1M14 10a5 5 0 0 0-7 0l-3 3a5 5 0 0 0 7 7l1-1"/>',
};
const icon = (k: string) => `<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICON[k]}</svg>`;

/** preview: the app's live preview. Nothing is sent or counted, and links don't leave the page. */
export function renderPage(o: Owner, c: PageContent, token: string, siteUrl: string, opts: { preview?: boolean; scroll?: number } = {}) {
  const P = !!opts.preview;
  const show = { about: true, services: true, portfolio: true, achievements: true, email: true, book: true, whatsapp: true, call: true, linkedin: true, website: true, ...(c.show || {}) };
  const premium = o.tier === 'premium';
  const b = premium && o.brand ? o.brand : null;
  // Premium brand: primary (header and buttons), accent, page background and one font. Only known values reach the CSS.
  const bg = hex(b?.bg) || BRAND_DEFAULT.bg, acc = hex(b?.accent) || BRAND_DEFAULT.accent, pg = hex(b?.page);
  const font = b ? FONTS.find((f) => f.name === b.font) : undefined;
  const ink = pg ? onColour(pg) : '';
  const vars = b ? `--bg:${bg};--fg:${hex(b.fg) || onColour(bg)};--acc:${acc};--save:${acc};--savefg:${onColour(acc)};`
    + (pg ? `--page:${pg};--ink:${ink};--sub:color-mix(in srgb,${ink} 62%,${pg});--sub2:color-mix(in srgb,${ink} 72%,${pg});--line:color-mix(in srgb,${ink} 14%,transparent);--line2:color-mix(in srgb,${ink} 9%,transparent);--panel:color-mix(in srgb,${ink} 5%,${pg});--field:${pg};` : '')
    + (font ? `--head:'${font.name}',${font.stack};--body:'${font.name}',${font.stack};` : '') : '';
  const role = [o.title, o.org, o.city].filter(Boolean).map(esc).join(' · ');
  const lengths = (o.hours?.lengths?.length ? o.hours.lengths : [15, 30]).filter((n) => n > 0);
  const platforms = o.hours?.platforms?.length ? o.hours.platforms : ['meet', 'zoom'];
  const base = `/api/card?t=${encodeURIComponent(token)}`;
  const l = c.links || {};
  const extra = [
    show.whatsapp && l.whatsapp && `<a class="btn" href="https://wa.me/${esc(l.whatsapp.replace(/\D/g, ''))}" data-ev="link_opened">${icon('wa')}WhatsApp</a>`,
    show.call && l.phone && `<a class="btn" href="tel:${esc(l.phone)}" data-ev="link_opened">${icon('phone')}Call</a>`,
    show.linkedin && l.linkedin && `<a class="btn" href="${esc(l.linkedin)}" rel="noopener" data-ev="link_opened">${icon('link')}LinkedIn</a>`,
    show.website && l.website && `<a class="btn" href="${esc(l.website)}" rel="noopener" data-ev="link_opened">${icon('link')}Website</a>`,
  ].filter(Boolean).join('');

  return `<!doctype html><html lang="en"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<meta name="robots" content="noindex,nofollow"><meta name="referrer" content="no-referrer">
<meta name="theme-color" content="${b ? bg : '#0D0E11'}">
<title>${esc(o.name)}</title>
${font ? `<link rel="stylesheet" href="${fontHref([font.name])}">` : ''}
<style>
:root{--bg:#0D0E11;--fg:#fff;--acc:#D8B76A;--save:var(--fg);--savefg:var(--bg);--page:#fff;--ink:#111;--sub:#6B6E73;--sub2:#55585E;--line:rgba(17,17,17,.12);--line2:rgba(17,17,17,.08);--panel:#F6F6F3;--field:#fff;--head:'Instrument Sans',system-ui,-apple-system,'Segoe UI',sans-serif;--body:system-ui,-apple-system,'Segoe UI',Roboto,sans-serif;${vars}}
*{box-sizing:border-box}html{-webkit-text-size-adjust:100%}
body{margin:0;background:var(--page);color:var(--ink);font:400 16px/1.55 var(--body);-webkit-font-smoothing:antialiased}
a{color:inherit}button,input,textarea{font:inherit;color:inherit}
.top{background:var(--bg);color:var(--fg);padding:max(28px,env(safe-area-inset-top)) 20px 28px}
.in{max-width:520px;margin:0 auto}
.who{display:flex;gap:14px;align-items:center}
.ph{width:64px;height:64px;flex:none;object-fit:cover;background:rgba(255,255,255,.12);filter:grayscale(1)}
.eb{margin:0 0 4px;font-size:11px;font-weight:600;letter-spacing:.14em;text-transform:uppercase;opacity:.65}
h1{margin:0;font:700 28px/1.05 var(--head);letter-spacing:-.035em}
.role{margin:14px 0 22px;font-size:14px;opacity:.75}
.btn{display:flex;align-items:center;justify-content:center;gap:8px;min-height:48px;padding:12px 14px;border:1.5px solid currentColor;background:none;font-weight:600;font-size:15px;text-decoration:none;cursor:pointer;width:100%}
.btn--fill{background:var(--save);color:var(--savefg);border-color:var(--save)}
.two{display:grid;grid-template-columns:1fr 1fr;gap:10px;margin-top:10px}
.more{display:grid;grid-template-columns:1fr 1fr;gap:10px;margin-top:10px}
main{padding:8px 20px 40px}
section{padding:22px 0;border-bottom:1px solid var(--line)}
section:last-child{border:0}
.k{margin:0 0 10px;font-size:11px;font-weight:600;letter-spacing:.14em;text-transform:uppercase;color:var(--sub)}
section .k::before{content:'';display:inline-block;width:6px;height:6px;margin:0 8px 1px 0;background:var(--acc)}
p{margin:0}ul{margin:0;padding:0;list-style:none}
li{padding:10px 0;border-top:1px solid var(--line2)}li:first-child{border:0;padding-top:0}
.pf a{display:flex;justify-content:space-between;gap:12px;text-decoration:none;font-weight:600}
.panel{background:var(--panel);padding:18px;margin:16px 0 0}
.panel h2{margin:0 0 4px;font:700 20px/1.1 var(--head);letter-spacing:-.03em}
.panel .s{font-size:14px;color:var(--sub2);margin-bottom:14px}
label{display:block;font-size:12px;font-weight:600;letter-spacing:.08em;text-transform:uppercase;color:var(--sub2);margin:12px 0 6px}
input,textarea{width:100%;border:1px solid color-mix(in srgb,var(--ink) 20%,transparent);background:var(--field);padding:12px;min-height:46px;border-radius:0}
textarea{min-height:110px;resize:vertical}
.go{margin-top:14px;background:var(--bg);color:var(--fg);border-color:var(--bg)}
.chips{display:flex;flex-wrap:wrap;gap:8px}
.chip{min-height:40px;padding:8px 12px;border:1px solid color-mix(in srgb,var(--ink) 25%,transparent);background:var(--field);cursor:pointer;font-size:14px;font-weight:600}
.chip[aria-pressed=true]{background:var(--bg);color:var(--fg);border-color:var(--bg)}
.chip:disabled{opacity:.35;text-decoration:line-through;cursor:default}
.ok{font-weight:600}.err{color:#a3261b;font-size:14px;margin-top:10px}
.hp{position:absolute;left:-9999px}
.check{display:flex;gap:10px;align-items:flex-start;text-transform:none;letter-spacing:0;font-size:14px;color:var(--ink);font-weight:400}
.check input{width:20px;min-height:20px;margin-top:2px}
footer{padding:24px 20px 40px;text-align:center;font-size:13px;color:var(--sub)}
footer a{text-decoration:underline}
[hidden]{display:none!important}
:focus-visible{outline:2px solid var(--acc);outline-offset:2px}
</style></head><body>
<header class="top"><div class="in">
<div class="who">${c.photo ? `<img class="ph" src="${esc(c.photo)}" alt="" width="64" height="64">` : ''}<div><p class="eb">${premium ? (b ? esc(o.org || 'Premium') : 'TSB Premium cardholder') : 'TSB Pro cardholder'}</p><h1>${esc(o.name)}</h1></div></div>
<p class="role">${role}</p>
<a class="btn btn--fill" href="${P ? '#' : `${base}&a=vcard`}" id="save">${icon('save')}Save contact</a>
<div class="two">${show.email ? `<button class="btn" data-open="email">${icon('mail')}Email</button>` : ''}${show.book ? `<button class="btn" data-open="book">${icon('cal')}Book a meeting</button>` : ''}</div>
${extra ? `<div class="more">${extra}</div>` : ''}
</div></header>
<main class="in">
<div class="panel" id="saved" hidden><h2>Saved to this phone only.</h2><p class="s">TSB counts the save, but ${esc(first(o.name))} won’t know it was you unless you tell them.</p><button class="btn" data-open="details">Send yours back</button></div>

<form class="panel" id="details" hidden><h2>Send your details to ${esc(first(o.name))}</h2><p class="s">Optional. Only ${esc(first(o.name))} sees them.</p>
<label for="d_n">Your name</label><input id="d_n" name="name" required maxlength="80" autocomplete="name">
<label for="d_p">Phone</label><input id="d_p" name="phone" maxlength="30" autocomplete="tel" inputmode="tel">
<label for="d_e">Email</label><input id="d_e" name="email" type="email" maxlength="120" autocomplete="email">
<label class="check"><input type="checkbox" name="consent" required> Share these with ${esc(first(o.name))} only. TSB won’t add me to any list.</label>
<input class="hp" name="website" tabindex="-1" autocomplete="off" aria-hidden="true">
<button class="btn go">Send my details</button><button class="btn" type="button" data-close style="margin-top:10px;border:0">No thanks</button><p class="err" hidden></p></form>

<form class="panel" id="email" hidden><h2>Email ${esc(first(o.name))}</h2><p class="s">Goes straight to ${esc(first(o.name))}’s inbox. Replies come from their own address.</p>
<label for="e_n">Your name</label><input id="e_n" name="name" required maxlength="80" autocomplete="name">
<label for="e_e">Your email</label><input id="e_e" name="email" type="email" required maxlength="120" autocomplete="email">
<label for="e_m">Message</label><textarea id="e_m" name="message" required maxlength="4000"></textarea>
<input class="hp" name="website" tabindex="-1" autocomplete="off" aria-hidden="true">
<button class="btn go">Send</button><p class="err" hidden></p></form>

<form class="panel" id="book" hidden><h2>Book a meeting</h2><p class="s">Times are West Africa Time (Lagos).</p>
<label>Length</label><div class="chips" data-pick="minutes">${lengths.map((n, i) => `<button type="button" class="chip" data-v="${n}" aria-pressed="${i === 0}">${n} min</button>`).join('')}</div>
<label>On</label><div class="chips" data-pick="platform">${platforms.map((p, i) => `<button type="button" class="chip" data-v="${esc(p)}" aria-pressed="${i === 0}">${p === 'zoom' ? 'Zoom' : 'Google Meet'}</button>`).join('')}</div>
<label>Day and time</label><div id="slots" class="chips"><span class="s">Loading free times…</span></div>
<label for="b_n">Your name</label><input id="b_n" name="name" required maxlength="80" autocomplete="name">
<label for="b_e">Your email</label><input id="b_e" name="email" type="email" required maxlength="120" autocomplete="email">
<label for="b_t">What’s it about? (optional)</label><input id="b_t" name="note" maxlength="300">
<input class="hp" name="website" tabindex="-1" autocomplete="off" aria-hidden="true">
<button class="btn go">Book</button><p class="err" hidden></p></form>

<div class="panel" id="done" hidden><h2 data-t></h2><p class="s" data-s></p><a class="btn" href="${esc(siteUrl)}/?utm_source=card" style="margin-top:6px">Want people to book you like this? See the cards</a></div>

${show.about && c.bio ? `<section><p class="k">About</p><p>${esc(c.bio).replace(/\n/g, '<br>')}</p></section>` : ''}
${show.services && c.services?.length ? `<section><p class="k">Services</p><ul>${c.services.map((s) => `<li>${esc(s)}</li>`).join('')}</ul></section>` : ''}
${show.portfolio && c.portfolio?.length ? `<section class="pf"><p class="k">Portfolio</p><ul>${c.portfolio.map((p) => `<li><a href="${esc(p.url)}" rel="noopener" data-ev="link_opened">${esc(p.title)}<span aria-hidden="true">→</span></a></li>`).join('')}</ul></section>` : ''}
${show.achievements && c.achievements?.length ? `<section><p class="k">Achievements</p><ul>${c.achievements.map((s) => `<li>${esc(s)}</li>`).join('')}</ul></section>` : ''}
</main>
<footer>This page opens from ${esc(first(o.name))}’s TSB Card. <a href="${esc(siteUrl)}/?utm_source=card">Get your own card →</a></footer>
<script>
(()=>{const B=${JSON.stringify(base)},P=${P},$=s=>document.querySelector(s),$$=s=>[...document.querySelectorAll(s)];
if(P){addEventListener('click',e=>{const a=e.target.closest&&e.target.closest('a');if(a){e.preventDefault();if(a.id==='save')open('saved')}},true);
 scrollTo(0,${Math.max(0, Math.round(opts.scroll || 0))});addEventListener('load',()=>scrollTo(0,${Math.max(0, Math.round(opts.scroll || 0))}));let t;addEventListener('scroll',()=>{clearTimeout(t);t=setTimeout(()=>parent.postMessage({tsbScroll:scrollY},'*'),60)},{passive:true});}
const open=id=>{$$('.panel').forEach(p=>p.hidden=p.id!==id);const el=$('#'+id);el.hidden=false;el.scrollIntoView({behavior:'smooth',block:'start'});if(id==='book')slots();};
$$('[data-open]').forEach(b=>b.onclick=()=>open(b.dataset.open));
$$('[data-close]').forEach(b=>b.onclick=()=>b.closest('.panel').hidden=true);
if(!P)$('#save').addEventListener('click',()=>setTimeout(()=>open('saved'),600));
if(!P)$$('[data-ev]').forEach(a=>a.addEventListener('click',()=>navigator.sendBeacon&&navigator.sendBeacon(B+'&a=ev&ev='+a.dataset.ev)));
const done=(t,s)=>{$$('.panel').forEach(p=>p.hidden=true);$('#done [data-t]').textContent=t;$('#done [data-s]').textContent=s;$('#done').hidden=false;$('#done').scrollIntoView({behavior:'smooth'});};
const post=async(a,f,extra)=>{const err=f.querySelector('.err'),btn=f.querySelector('.go');err.hidden=true;btn.disabled=true;
 const body=Object.fromEntries(new FormData(f));Object.assign(body,extra||{});
 if(P){await new Promise(r=>setTimeout(r,250));btn.disabled=false;return{ok:true,when:'The time you picked'}}
 try{const r=await fetch(B+'&a='+a,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)});const d=await r.json();if(!r.ok)throw new Error(d.error||'Please try again.');return d;}
 catch(e){err.textContent=e.message;err.hidden=false;throw e}finally{btn.disabled=false}};
$('#details').onsubmit=async e=>{e.preventDefault();await post('details',e.target);done('Sent.','Only ${esc(first(o.name))} sees your details. Nothing else is done with them.');};
$('#email').onsubmit=async e=>{e.preventDefault();await post('email',e.target);done('Your email is on its way.','${esc(first(o.name))} will reply from their own address. Nothing else is done with your email.');};
const pick=k=>$('[data-pick='+k+'] [aria-pressed=true]')?.dataset.v;
$$('[data-pick] .chip').forEach(c=>c.onclick=()=>{c.parentNode.querySelectorAll('.chip').forEach(x=>x.setAttribute('aria-pressed',x===c));if(c.parentNode.dataset.pick==='minutes')slots();});
let at='';
async function slots(){const box=$('#slots');box.innerHTML='<span class="s">Loading free times…</span>';at='';
 try{const d=P?{days:[{label:'Your next working day (sample times)',slots:['09:00','09:30','10:00','10:30','11:00','14:00'].map((time,i)=>({time,at:time,free:i!==2}))}]}:await (await fetch(B+'&a=slots&minutes='+pick('minutes'))).json();box.innerHTML='';
 if(!d.days||!d.days.length){box.innerHTML='<span class="s">No free times this week. Try email instead.</span>';return}
 d.days.forEach(day=>{const h=document.createElement('p');h.className='k';h.style.cssText='width:100%;margin:10px 0 0';h.textContent=day.label;box.append(h);
  day.slots.forEach(s=>{const b=document.createElement('button');b.type='button';b.className='chip';b.textContent=s.time;b.disabled=!s.free;b.setAttribute('aria-pressed','false');
  b.onclick=()=>{box.querySelectorAll('.chip').forEach(x=>x.setAttribute('aria-pressed',x===b));at=s.at};box.append(b)})});}
 catch(e){box.innerHTML='<span class="s">Couldn’t load times. Please try again.</span>'}}
$('#book').onsubmit=async e=>{e.preventDefault();const err=e.target.querySelector('.err');if(!at){err.textContent='Pick a time first.';err.hidden=false;return}
 const d=await post('book',e.target,{at,minutes:+pick('minutes'),platform:pick('platform')});done('You’re booked.',d.when+'. The invite and link are in your inbox.');};
})();
</script></body></html>`;
}

/** A neutral page that reveals nothing about whether a code exists. */
export function notFound(siteUrl: string) {
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><title>TSB</title>
<style>body{margin:0;min-height:100vh;display:grid;place-items:center;background:#0D0E11;color:#fff;font:16px/1.5 system-ui,sans-serif;text-align:center;padding:24px}a{color:#D8B76A}</style></head>
<body><div><p style="font-weight:700;font-size:22px;margin:0 0 8px">This page isn’t available.</p><p style="opacity:.7;margin:0 0 18px">Check the card and scan it again.</p><a href="${esc(siteUrl)}">tsbcard.ng</a></div></body></html>`;
}

export function vcard(o: Owner & { email?: string; phone?: string; website?: string }) {
  const v = (s = '') => s.replace(/([,;\\])/g, '\\$1').replace(/\n/g, '\\n');
  const parts = o.name.split(' ');
  return [
    'BEGIN:VCARD', 'VERSION:3.0', `N:${v(parts.slice(1).join(' '))};${v(parts[0])};;;`, `FN:${v(o.name)}`,
    o.org && `ORG:${v(o.org)}`, o.title && `TITLE:${v(o.title)}`,
    o.phone && `TEL;TYPE=CELL:${v(o.phone)}`, o.email && `EMAIL:${v(o.email)}`,
    o.website && `URL:${v(o.website)}`, o.city && `ADR;TYPE=WORK:;;;${v(o.city)};;;`,
    'NOTE:From a TSB Card', 'END:VCARD',
  ].filter(Boolean).join('\r\n');
}
