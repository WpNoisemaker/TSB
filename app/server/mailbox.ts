// Connecting your own email without knowing anything about mail servers: from the address alone,
// work out who runs the mailbox and how to sign in to it.
import { resolveMx, resolveSrv } from 'node:dns/promises';
import nodemailer from 'nodemailer';
import { HttpError } from './lib.js';

// Run by Google: these can use the Connect Gmail button.
const GOOGLE = ['google.com', 'googlemail.com', 'gmail.com'];

type Server = { host: string; port: number };

// These refuse a normal password from other apps, so we confirm the address with an emailed code instead.
const CODE_ONLY = [...GOOGLE, 'outlook.com', 'hotmail.com', 'live.com', 'msn.com', 'yahoo.com', 'yahoo.co.uk', 'ymail.com', 'yahoodns.net', 'icloud.com', 'me.com', 'mac.com'];
// Mail host → its outgoing servers, where they can't be guessed from the domain.
const KNOWN: [string, string[]][] = [
  ['zoho.com', ['smtppro.zoho.com', 'smtp.zoho.com']],
  ['zoho.eu', ['smtppro.zoho.eu', 'smtp.zoho.eu']],
  ['privateemail.com', ['mail.privateemail.com']],
  ['titan.email', ['smtp.titan.email']],
  ['hostinger.com', ['smtp.hostinger.com']],
  ['secureserver.net', ['smtpout.secureserver.net']],
];

const under = (host: string, base: string) => host === base || host.endsWith('.' + base);
const TIMEOUT = { connectionTimeout: 5000, greetingTimeout: 5000, socketTimeout: 8000, dnsTimeout: 5000 };
// Always encrypted, so a password is never sent in the clear.
const transport = (s: Server, auth?: { user: string; pass: string }) =>
  nodemailer.createTransport({ ...s, secure: s.port === 465, requireTLS: s.port !== 465, auth, ...TIMEOUT });

/** The mail hosts of a domain, closest first. */
const mailHosts = async (domain: string) =>
  (await resolveMx(domain).catch(() => [])).sort((a, b) => a.priority - b.priority).map((r) => r.exchange.toLowerCase().replace(/\.$/, '')).filter(Boolean);

/** Is this a Gmail address, or company email hosted by Google? */
export async function onGoogle(address: string) {
  const domain = address.split('@')[1];
  return [domain, ...(await mailHosts(domain))].some((n) => GOOGLE.some((b) => under(n, b)));
}

/** The outgoing servers that answer for this address, best first. Empty: use an emailed code. */
export async function findServers(address: string): Promise<Server[]> {
  const domain = address.split('@')[1];
  const mx = await mailHosts(domain);
  const names = [domain, ...mx];
  if (names.some((n) => CODE_ONLY.some((b) => under(n, b)))) return [];

  const known = KNOWN.find(([base]) => names.some((n) => under(n, base)))?.[1];
  const srv = known ? [] : await resolveSrv(`_submissions._tcp.${domain}`).catch(() => []);
  const hosts = known || [...new Set([...srv.map((r) => r.name.toLowerCase()).filter((n) => n && n !== '.'), ...mx.slice(0, 2), `mail.${domain}`, `smtp.${domain}`])];
  const tries = hosts.flatMap((host) => [465, 587].map((port) => ({ host, port })));
  const up = await Promise.all(tries.map((s) => transport(s).verify().then(() => true, () => false)));
  // One port per host is enough.
  return tries.filter((s, i) => up[i] && !(s.port === 587 && up[i - 1]));
}

/** Signs in with the address and password. Returns the server that accepted them. */
export async function signInto(address: string, pass: string): Promise<Server> {
  const servers = (await findServers(address)).slice(0, 2);
  let refused = false;
  for (const s of servers) {
    try {
      await transport(s, { user: address, pass }).verify();
      return s;
    } catch (e) {
      if ((e as { code?: string }).code === 'EAUTH') refused = true;
      else console.error('mailbox', s.host, e);
    }
  }
  throw new HttpError(400, refused ? 'That password didn’t work. Check it and try again, or use a code instead.' : 'We couldn’t reach that mailbox. Use a code instead.');
}
