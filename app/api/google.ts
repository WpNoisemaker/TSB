// Connect Google Calendar (for booked meetings with Meet links), and Connect Gmail (send only, Premium).
// Both come back to the same callback, so only one address is registered with Google.
import type { VercelRequest, VercelResponse } from '@vercel/node';
import { db, env, handle, HttpError, user, clean } from '../server/lib.js';
import { authUrl, connect, ownerFromState, gmailUrl, gmailOwner, gmailConnect } from '../server/google.js';

const COOKIE = 'tsb_gmail';
const cookie = (value: string, age: number) => `${COOKIE}=${value}; Path=/api/google; Max-Age=${age}; HttpOnly; Secure; SameSite=Lax`;
const premiumOnly = async (id: string) => {
  const { data } = await db().from('profiles').select('tier').eq('id', id).single();
  if (data?.tier !== 'premium') throw new HttpError(403, 'Connecting your own email comes with TSB Premium.');
};

export default handle(async (req: VercelRequest, res: VercelResponse) => {
  const a = String(req.query.a || req.body?.a || '');
  if (a === 'callback' && String(req.query.state || '').startsWith('gmail.')) {
    res.setHeader('Set-Cookie', cookie('', 0));
    try {
      if (req.query.error) throw new HttpError(400, 'cancelled');
      const owner = gmailOwner(String(req.query.state), req.cookies?.[COOKIE] || '');
      await premiumOnly(owner);
      const { address, token_enc } = await gmailConnect(String(req.query.code || ''));
      const { error } = await db().from('profiles').update({ mailbox: { address, via: 'google', token_enc } }).eq('id', owner);
      if (error) throw error;
      return void res.redirect(302, `${env.appUrl}/me/email?gmail=on`);
    } catch (e) {
      console.error('gmail connect', e);
      return void res.redirect(302, `${env.appUrl}/me/email?gmail=failed`);
    }
  }
  if (a === 'callback') {
    try {
      if (req.query.error) throw new HttpError(400, 'cancelled');
      await connect(ownerFromState(String(req.query.state || '')), String(req.query.code || ''));
      return void res.redirect(302, `${env.appUrl}/me/accounts?google=on`);
    } catch {
      return void res.redirect(302, `${env.appUrl}/me/accounts?google=failed`);
    }
  }
  if (req.method !== 'POST') throw new HttpError(405, 'Method not allowed');
  const u = await user(req);
  if (a === 'start') return { url: authUrl(u.id) };
  if (a === 'gmail') {
    await premiumOnly(u.id);
    const { url, nonce } = gmailUrl(u.id, clean(req.body?.address, 200));
    res.setHeader('Set-Cookie', cookie(nonce, 900));
    return { url };
  }
  if (a === 'disconnect') {
    await db().from('connections').delete().eq('owner', u.id).eq('provider', 'google');
    return { ok: true };
  }
  throw new HttpError(400, 'Unknown action');
});
