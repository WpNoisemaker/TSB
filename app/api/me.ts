// Signed-in actions that need the server: order more / upgrade (hand-off to tsbcard.ng checkout),
// approve a website sign-in (scan-to-sign-in), and exchange cards with another cardholder.
import type { VercelRequest } from '@vercel/node';
import { db, handle, HttpError, user, callWp, tokenHash, notify, clean } from '../server/lib.js';
import { send } from '../server/mail.js';

export default handle(async (req: VercelRequest) => {
  if (req.method !== 'POST') throw new HttpError(405, 'Method not allowed');
  const u = await user(req);
  const b = (req.body || {}) as Record<string, string>;

  if (b.a === 'therapists') {
    // Every active therapist added in Admin. Read with the server key so the list never depends on RLS set-up.
    // `*` so the list still loads before the date columns are added in Supabase.
    const { data, error } = await db().from('therapists').select('*').order('name');
    if (error) throw new HttpError(500, `Couldn’t load the psychologists: ${error.message}`);
    const rows = data || [];
    // `active` is "Taking bookings" in Admin. A null counts as on, like a new therapist.
    const on = rows.filter((t) => t.active !== false);
    const list = (v: unknown) => (Array.isArray(v) ? v : []);
    return {
      therapists: on.map((t) => ({ id: t.id, name: t.name, credentials: t.credentials, bio: t.bio, slots: list(t.slots), dates: list(t.dates), days_off: list(t.days_off) })),
      off: rows.length - on.length,
    };
  }

  if (b.a === 'order') {
    const kind = b.kind === 'upgrade' ? 'upgrade' : 'reorder';
    const { data: pack } = await db().from('packs').select('woo_order, tier').eq('owner', u.id).not('woo_order', 'is', null).order('created_at', { ascending: false }).limit(1).maybeSingle();
    if (!pack?.woo_order) throw new HttpError(404, 'We couldn’t find your first order. Message us on WhatsApp.');
    if (kind === 'upgrade' && pack.tier === 'premium') throw new HttpError(400, 'You’re already on Premium.');
    const r = await callWp('handoff', { kind, order: pack.woo_order, email: u.email });
    return { url: r.pay_url, order: r.order };
  }

  if (b.a === 'event-message') {
    // Message everyone who answered yes or maybe. Each guest gets their own email; replies come back to the host.
    const { data: ev } = await db().from('events').select('id, title').eq('id', b.event).eq('owner', u.id).single();
    if (!ev) throw new HttpError(404, 'Event not found.');
    const text = clean(b.text, 3000);
    if (!text) throw new HttpError(400, 'Write a message first.');
    const { data: me } = await db().from('profiles').select('name, email_handle').eq('id', u.id).single();
    const { data: guests } = await db().from('rsvps').select('email').eq('event_id', ev.id).neq('answer', 'no').neq('email', '');
    const to = [...new Set((guests || []).map((g) => g.email.toLowerCase()))];
    await Promise.all(to.map((addr) => send({ to: addr, replyTo: u.email, subject: `${ev.title}: a note from ${me?.name || 'your host'}`, text, brand: { title: ev.title, body: text, note: `From ${me?.name || 'your host'}. Reply to this email to answer them.` } })));
    return { sent: to.length };
  }

  if (b.a === 'web-signin') {
    const sid = String(b.sid || '');
    if (!/^[a-zA-Z0-9]{20,64}$/.test(sid)) throw new HttpError(400, 'That sign-in code has expired. Refresh the page on tsbcard.ng.');
    await callWp('qr/approve', { sid, email: u.email });
    return { ok: true };
  }

  if (b.a === 'exchange') {
    const token = String(b.token || '');
    const { data: card } = await db().from('cards').select('card_no, packs(owner)').eq('token_hash', tokenHash(token)).maybeSingle();
    const other = (card?.packs as unknown as { owner: string | null } | null)?.owner;
    if (!other) throw new HttpError(404, 'That card isn’t set up yet, so there’s nothing to exchange.');
    if (other === u.id) throw new HttpError(400, 'That’s one of your own cards.');
    const { data: people } = await db().from('profiles').select('id, name, title, org, tier, email_handle, phone').in('id', [u.id, other]);
    const me = people?.find((p) => p.id === u.id), them = people?.find((p) => p.id === other);
    if (!me || !them) throw new HttpError(404, 'Not found');
    const at = new Date().toISOString();
    const row = (owner: string, p: typeof me) => ({
      owner, name: p.name, role: [p.title, p.org].filter(Boolean).join(', '), phone: p.phone || '',
      source: 'exchange', stage: 'new', how_met: { via: 'exchange', at, place: b.place || '' },
    });
    for (const [owner, p] of [[u.id, them], [other, me]] as const) {
      const { data: has } = await db().from('contacts').select('id').eq('owner', owner).eq('name', p.name).eq('source', 'exchange').maybeSingle();
      if (!has) await db().from('contacts').insert(row(owner, p));
    }
    await notify(other, 'exchange', `${me.name} exchanged cards with you.`, '/network');
    return { name: them.name, role: [them.title, them.org].filter(Boolean).join(', '), tier: them.tier };
  }

  throw new HttpError(400, 'Unknown action');
});
