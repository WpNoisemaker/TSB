// Connect Google Calendar (for booked meetings with Meet links). Gmail is never requested.
import type { VercelRequest, VercelResponse } from '@vercel/node';
import { db, env, handle, HttpError, user } from '../server/lib.js';
import { authUrl, connect, ownerFromState } from '../server/google.js';

export default handle(async (req: VercelRequest, res: VercelResponse) => {
  const a = String(req.query.a || req.body?.a || '');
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
  if (a === 'disconnect') {
    await db().from('connections').delete().eq('owner', u.id).eq('provider', 'google');
    return { ok: true };
  }
  throw new HttpError(400, 'Unknown action');
});
