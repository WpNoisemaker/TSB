// Posts from the WordPress site, for Business news, The Corner and shared stories.
import { env } from './lib.js';

export type WpPost = {
  id: number; date: string; link: string; title: { rendered: string }; excerpt: { rendered: string }; content?: { rendered: string };
  _embedded?: { 'wp:featuredmedia'?: { source_url?: string }[]; 'wp:term'?: { name: string; slug: string }[][] };
};

const text = (html: string) => html.replace(/<[^>]+>/g, '').replace(/&#8217;/g, '’').replace(/&#8216;/g, '‘').replace(/&#8220;/g, '“').replace(/&#8221;/g, '”').replace(/&#8211;/g, '–').replace(/&#8212;/g, '—').replace(/&amp;/g, '&').replace(/&hellip;|\[&hellip;\]/g, '…').replace(/&nbsp;/g, ' ').trim();

export function mapPost(p: WpPost, full = false) {
  const terms = p._embedded?.['wp:term']?.[0] || [];
  const words = text(p.content?.rendered || p.excerpt.rendered).split(/\s+/).length;
  return {
    id: p.id, date: p.date, link: p.link, title: text(p.title.rendered), excerpt: text(p.excerpt.rendered),
    image: p._embedded?.['wp:featuredmedia']?.[0]?.source_url || '',
    category: terms[0]?.name || 'Briefing', corner: terms.some((t) => t.slug === 'corner'),
    minutes: Math.max(1, Math.round(words / 220)),
    html: full ? p.content?.rendered || '' : undefined,
  };
}

export async function wpPost(id: number) {
  const r = await fetch(`${env.wpUrl}/wp-json/wp/v2/posts/${id}?_embed=1`);
  if (!r.ok) return null;
  return mapPost(await r.json(), true);
}

