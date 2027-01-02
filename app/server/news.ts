// Business news from top sources, grouped the way a news reader does it: one story, every outlet covering it.
// Reads each publisher's public RSS feed. We keep the headline, a one-line summary, the picture the feed offers
// and the link; the article itself always opens on the publisher's own site.
export type Topic = 'Nigeria' | 'Africa' | 'World' | 'Markets' | 'Tech';
export type NewsItem = { source: string; title: string; link: string; date: string };
export type NewsStory = NewsItem & { id: string; summary: string; image: string; topics: Topic[]; more: NewsItem[] };

/** `mixed` feeds carry general news too, so only their business headlines are kept. */
const FEEDS: { source: string; url: string; topic: Topic; mixed?: boolean }[] = [
  { source: 'Nairametrics', url: 'https://nairametrics.com/feed/', topic: 'Nigeria' },
  { source: 'BusinessDay', url: 'https://businessday.ng/feed/', topic: 'Nigeria', mixed: true },
  { source: 'Premium Times', url: 'https://www.premiumtimesng.com/category/business/feed', topic: 'Nigeria' },
  { source: 'Vanguard', url: 'https://www.vanguardngr.com/category/business/feed/', topic: 'Nigeria' },
  { source: 'Punch', url: 'https://punchng.com/topics/business/feed/', topic: 'Nigeria', mixed: true },
  { source: 'Business Insider Africa', url: 'https://africa.businessinsider.com/rss', topic: 'Africa', mixed: true },
  { source: 'African Business', url: 'https://african.business/feed', topic: 'Africa' },
  { source: 'TechCabal', url: 'https://techcabal.com/feed/', topic: 'Tech' },
  { source: 'TechCrunch', url: 'https://techcrunch.com/feed/', topic: 'Tech' },
  { source: 'BBC', url: 'https://feeds.bbci.co.uk/news/business/rss.xml', topic: 'World' },
  { source: 'Bloomberg', url: 'https://feeds.bloomberg.com/markets/news.rss', topic: 'Markets' },
  { source: 'Wall Street Journal', url: 'https://feeds.content.dowjones.io/public/rss/RSSMarketsMain', topic: 'Markets' },
  { source: 'Financial Times', url: 'https://www.ft.com/global-economy?format=rss', topic: 'World' },
  { source: 'New York Times', url: 'https://rss.nytimes.com/services/xml/rss/nyt/Business.xml', topic: 'World' },
  { source: 'The Economist', url: 'https://www.economist.com/business/rss.xml', topic: 'World' },
  { source: 'Fortune', url: 'https://fortune.com/feed/', topic: 'World', mixed: true },
];
const BUSINESS = /\b(business|econom\w*|market\w*|stocks?|shares?|bank\w*|invest\w*|trade|tariffs?|prices?|oil|petrol|fuel|gas|naira|dollar|inflation|rates?|tax\w*|funding|startups?|compan(?:y|ies)|firms?|billion|million|trillion|revenue|profits?|deal|acqui\w*|merger|ipo|ceo|export\w*|import\w*|debt|loans?|bonds?|industry|manufactur\w*|airlines?|refiner\w*|jobs|wages?|budget|gdp|cbn|ngx|imf|fintech)\b/i;
const MARKETS = /\b(stocks?|shares|bonds?|naira|forex|exchange rate|ngx|equities|crude|oil prices?|bitcoin|crypto|treasury|inflation|interest rates?|wall street|investors?)\b/i;
const NIGERIA = /\b(nigerian?s?|naira|cbn|ngx|lagos|abuja|dangote)\b/i;
const ABROAD = /\b(US|U\.S\.|Iran\w*|Israel\w*|Gulf|China|Chinese|Trump|UK|Brit\w+|Europe\w*|Russia\w*|Ukrain\w*|India\w*|America\w*|Canad\w*|Japan\w*)\b/; // capitals matter: not "us"
const AFRICA = /\b(africa\w*|kenya\w*|ghana\w*|egypt\w*|ethiopia\w*|rwanda\w*|senegal\w*|morocc\w*|uganda\w*|tanzania\w*)\b/i;
const TECH = /\b(ai|tech|startups?|fintech|software|chips?|nvidia|openai|google|apple|microsoft|app)\b/i;

const NAMED: Record<string, string> = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', hellip: '…', rsquo: '’', lsquo: '‘', rdquo: '”', ldquo: '“', ndash: '–', mdash: '—', pound: '£', euro: '€' };
const decode = (s: string) => s.replace(/&(#x[\da-f]+|#\d+|[a-z]+);/gi, (all, e: string) => {
  if (e[0] !== '#') return NAMED[e.toLowerCase()] ?? all;
  const n = /^#x/i.test(e) ? parseInt(e.slice(2), 16) : Number(e.slice(1));
  return n > 0 && n <= 0x10ffff ? String.fromCodePoint(n) : '';
});
const raw = (xml: string, tag: string) => (xml.match(new RegExp(`<${tag}\\b[^>]*>([\\s\\S]*?)</${tag}>`, 'i'))?.[1] || '').replace(/<!\[CDATA\[|\]\]>/g, '').trim();
/** Feed text to plain text. Some feeds escape their HTML, so unescape, strip the tags, then unescape what's left. */
const plain = (s: string) => decode(decode(s).replace(/<[^>]*>/g, ' ')).replace(/\s+/g, ' ').trim();
const https = (u: string) => { try { const x = new URL(decode(u).trim()); return x.protocol === 'https:' ? x.href : ''; } catch { return ''; } };

function picture(item: string) {
  const media = [...item.matchAll(/<(?:media:content|media:thumbnail|enclosure)\b[^>]*>/gi)].map((m) => m[0])
    .filter((t) => !/(?:type|medium)="(?:video|audio)/i.test(t))
    .map((t) => ({ url: t.match(/\burl="([^"]+)"/i)?.[1] || '', w: Number(t.match(/\bwidth="(\d+)"/i)?.[1] || 0) }))
    .filter((t) => t.url);
  // The smallest one that is still sharp at full width on a phone, to spare people's data.
  const best = media.filter((t) => t.w >= 440).sort((a, b) => a.w - b.w)[0] || media.sort((a, b) => b.w - a.w)[0];
  const url = best?.url || raw(item, 'main_image') || decode(raw(item, 'description')).match(/<img\b[^>]*\bsrc="([^"]+)"/i)?.[1] || '';
  return https(url).replace('/standard/240/', '/standard/480/');
}

type Parsed = NewsItem & { summary: string; image: string; topics: Topic[] };
export function parseFeed(xml: string, feed: (typeof FEEDS)[number], now = Date.now()): Parsed[] {
  const out: Parsed[] = [];
  for (const [item] of xml.matchAll(/<item\b[\s\S]*?<\/item>/gi)) {
    const title = plain(raw(item, 'title'));
    const link = https(raw(item, 'link'));
    const at = Date.parse(raw(item, 'pubDate'));
    if (!title || !link || !at || now - at > 4 * 864e5) continue;
    let summary = plain(raw(item, 'description')).replace(/\s*(Read more:|The post .* appeared first on).*$/i, '');
    if (summary.length > 180) summary = summary.slice(0, 180).replace(/\s+\S*$/, '') + '…';
    const text = `${title} ${summary}`;
    if (feed.mixed && !BUSINESS.test(title)) continue;
    // A Nigerian outlet reporting on somewhere else is world news.
    const topics = new Set<Topic>([feed.topic === 'Nigeria' && ABROAD.test(title) && !NIGERIA.test(text) ? 'World' : feed.topic]);
    if (NIGERIA.test(text)) topics.add('Nigeria');
    if (AFRICA.test(text) || topics.has('Nigeria') || feed.source === 'TechCabal') topics.add('Africa');
    if (MARKETS.test(title)) topics.add('Markets');
    if (TECH.test(title)) topics.add('Tech');
    // Some outlets stamp Lagos time as UTC, an hour ahead. Never show a time in the future.
    out.push({ source: feed.source, title, link, date: new Date(Math.min(at, now)).toISOString(), summary, image: picture(item), topics: [...topics] });
    if (out.length >= 20) break;
  }
  return out;
}

const STOP = new Set('the and for are was were has have had its his her their our your you who what why how when where will would could can may might about after before amid over under into from with without that this these those than then but not new says said say more most all out off get gets here year years day days week 2026 2027 2028 top big first last next may set sets got how'.split(' '));
const words = (t: string) => new Set(t.toLowerCase().replace(/[’']s\b/g, '').split(/[^\p{L}\p{N}]+/u).filter((w) => w.length > 1 && !STOP.has(w)).map((w) => (w.length > 4 ? w.replace(/(?:ing|ed|es|s)$/, '') : w)));

/** Group headlines about the same event, then rank: more outlets and fresher first, without one outlet filling the page. */
export function group(items: Parsed[], now = Date.now()): NewsStory[] {
  const bags = items.map((i) => words(i.title));
  const seen = new Map<string, number>();
  bags.forEach((b) => b.forEach((w) => seen.set(w, (seen.get(w) || 0) + 1)));
  const weight = (w: string) => Math.log(1 + items.length / (seen.get(w) || 1)); // rare words say more about the event
  const size = (b: Set<string>) => [...b].reduce((s, w) => s + weight(w), 0);
  const order = items.map((_, i) => i).sort((a, b) => items[b].date.localeCompare(items[a].date));
  const groups: number[][] = [];
  for (const i of order) {
    const match = groups.find((g) => {
      const other = bags[g[0]];
      const shared = [...bags[i]].filter((w) => other.has(w));
      return shared.length >= 3 && shared.reduce((s, w) => s + weight(w), 0) / Math.min(size(bags[i]), size(other)) >= 0.42;
    });
    if (match) match.push(i); else groups.push([i]);
  }
  const stories = groups.map((g) => {
    const lead = items[g.find((i) => items[i].image) ?? g[0]];
    const more: NewsItem[] = [];
    for (const i of g) {
      const { source, title, link, date } = items[i];
      if (source !== lead.source && !more.some((m) => m.source === source)) more.push({ source, title, link, date });
    }
    const fresh = Math.max(...g.map((i) => Date.parse(items[i].date)));
    const topics = [...new Set(g.flatMap((i) => items[i].topics))];
    return { story: { id: lead.link, ...lead, topics, more }, score: (1 + more.length) * 0.5 ** ((now - fresh) / 36e5 / 12) };
  });
  const used = new Map<string, number>();
  const out: NewsStory[] = [];
  while (stories.length && out.length < 90) {
    let best = 0, top = -1;
    stories.forEach((s, i) => { const v = s.score * 0.6 ** (used.get(s.story.source) || 0); if (v > top) { top = v; best = i; } });
    const [{ story }] = stories.splice(best, 1);
    used.set(story.source, (used.get(story.source) || 0) + 1);
    out.push(story);
  }
  return out;
}

/** Every feed at once. A slow or broken one is skipped, never the whole page. */
export async function news() {
  const got = await Promise.allSettled(FEEDS.map(async (f) => {
    const r = await fetch(f.url, { headers: { 'User-Agent': 'Mozilla/5.0 (compatible; NewsReader/1.0)', Accept: 'application/rss+xml, application/xml, text/xml' }, signal: AbortSignal.timeout(6000) });
    if (!r.ok) throw new Error(`${f.source} ${r.status}`);
    return parseFeed(await r.text(), f);
  }));
  got.forEach((g) => { if (g.status === 'rejected') console.error('news feed', g.reason?.message || g.reason); });
  const items = got.flatMap((g) => (g.status === 'fulfilled' ? g.value : []));
  return { updated: new Date().toISOString(), sources: [...new Set(items.map((i) => i.source))], stories: group(items) };
}
