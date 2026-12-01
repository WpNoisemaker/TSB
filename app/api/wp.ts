// Calls from the WordPress site (TSB Core), signed with TSB_SECRET.
//  paid   → create the pack and one record per card; returns the activation code and the card links for printing.
//  ping   → connection test from Settings → TSB Card; the signature check above is the test.
//  status → mirror the order status (proof sent, printing, shipped, delivered…) to the app.
// Replays are safe: codes and links are derived from the order number, so the answer never changes.
import type { VercelRequest } from '@vercel/node';
import { db, env, handle, HttpError, rawBody, verifySigned, cardToken, activationCode, tokenHash, codeHash, notify } from '../server/lib.js';

const STATUS: Record<string, string> = {
  processing: 'ordered', 'tsb-proof-sent': 'proof', 'tsb-changes': 'proof', 'tsb-approved': 'approved',
  'tsb-printing': 'printing', 'tsb-shipped': 'shipped', 'tsb-delivered': 'delivered', completed: 'delivered',
  cancelled: 'cancelled', refunded: 'cancelled',
};

export const config = { api: { bodyParser: false } };

export default handle(async (req: VercelRequest) => {
  if (req.method !== 'POST') throw new HttpError(405, 'Method not allowed');
  const body = await rawBody(req);
  verifySigned(body, String(req.headers['x-tsb-time'] || ''), String(req.headers['x-tsb-signature'] || ''));
  const p = JSON.parse(body) as {
    event: string; order: string; status?: string; tier?: 'pro' | 'premium'; size?: number; finish?: string; layout?: string;
    printed?: Record<string, string>; buyer?: Record<string, string>;
  };
  if (p.event === 'ping') return { ok: true }; // "Test the app connection" in WordPress
  const order = String(p.order || '');
  if (!order) throw new HttpError(400, 'order is required');

  if (p.event === 'paid') {
    const tier = p.tier === 'premium' ? 'premium' : 'pro';
    const size = Math.min(500, Math.max(1, Number(p.size) || (tier === 'premium' ? 25 : 50)));
    let { data: pack } = await db().from('packs').select('id, size').eq('woo_order', order).maybeSingle();
    if (!pack) {
      // A reorder or upgrade from an existing cardholder: the new pack belongs to the same account and page.
      const email = String(p.buyer?.email || '').toLowerCase();
      const { data: prev } = email ? await db().from('packs').select('owner').eq('buyer->>email', email).not('owner', 'is', null).limit(1).maybeSingle() : { data: null };
      const { data: created, error } = await db().from('packs').insert({
        woo_order: order, tier, size, status: 'ordered', code_hash: codeHash(activationCode(order)),
        finish: p.finish || 'black', layout: p.layout || 'horizontal', printed: p.printed || {}, buyer: { ...(p.buyer || {}), email },
        owner: prev?.owner ?? null,
      }).select('id, size').single();
      if (error) throw new HttpError(500, error.message);
      pack = created;
      const rows = Array.from({ length: size }, (_, i) => ({ pack_id: created.id, card_no: i + 1, token_hash: tokenHash(cardToken(order, i + 1)) }));
      const { error: e2 } = await db().from('cards').insert(rows);
      if (e2) throw new HttpError(500, e2.message);
      if (prev?.owner) await notify(prev.owner, 'order', `Order ${order} is paid. Your new ${tier === 'premium' ? 'Premium' : 'Pro'} pack is being prepared.`, '/card/orders');
    }
    return {
      pack: pack!.id,
      code: activationCode(order),
      cards: Array.from({ length: pack!.size }, (_, i) => ({ no: i + 1, url: `${env.appUrl}/c/${cardToken(order, i + 1)}` })),
    };
  }

  if (p.event === 'status') {
    const status = STATUS[String(p.status)];
    if (!status) return { ok: true, ignored: true };
    const { data: pack } = await db().from('packs').select('id, owner, status, tier').eq('woo_order', order).maybeSingle();
    if (!pack) return { ok: true, ignored: true };
    if (pack.status !== 'active' || status === 'cancelled') await db().from('packs').update({ status }).eq('id', pack.id);
    if (pack.owner) {
      const label: Record<string, string> = { proof: 'Your proof is on WhatsApp. Reply APPROVE to print.', approved: 'Design approved. Printing starts now.', printing: 'Your cards are printing.', shipped: 'Your cards are on their way.', delivered: 'Your cards have arrived. Scan one to switch the pack on.' };
      if (label[status]) await notify(pack.owner, 'order', `Order ${order}: ${label[status]}`, '/card/orders');
      if (status === 'delivered' && pack.tier === 'premium') await db().from('profiles').update({ tier: 'premium' }).eq('id', pack.owner);
    }
    return { ok: true };
  }

  throw new HttpError(400, 'Unknown event');
});
