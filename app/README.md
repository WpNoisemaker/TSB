# TSB App

The app at **tsbcard.vercel.app** (later your own domain, such as app.tsbcard.ng): a PWA (Vite + React) on Vercel, with Supabase for sign-in and data. The card pages (`/c/…`) and shared stories (`/n/…`) are served by the same Vercel project.

Without Supabase keys it runs in **demo mode** with Bello's account (`?tier=premium` shows Premium), so you can click through everything before anything is set up.

```bash
cd app && npm install
npm run dev          # http://localhost:5173 (demo mode until .env.local has keys)
npm run build        # type-check + production build
node scripts/check-schema.mjs   # runs supabase/schema.sql in an in-memory Postgres
```

## Going live (about 20 minutes)

1. **Supabase**: create a project, open the SQL editor and run `supabase/schema.sql` (safe to run again).
   - Authentication → URL Configuration: set Site URL to `https://tsbcard.vercel.app` and add `https://tsbcard.vercel.app/**` to Redirect URLs.
2. **Vercel**: import the repo with **Root directory `app`**. Add the variables below, deploy, then add the domain `app.tsbcard.ng` (a CNAME to `cname.vercel-dns.com` at your DNS host).
3. **WordPress**: Settings → TSB Card → *App connection*: paste the same `TSB_SECRET`. The web app URL is already `https://tsbcard.vercel.app`.
4. **Email (Resend)**: verify `tsbcard.ng`, then add an inbound route for `*@tsbcard.ng` to
   `https://tsbcard.vercel.app/api/mail?a=inbound&key=INBOUND_SECRET`.

| Variable | Where it comes from |
| --- | --- |
| `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY` | Supabase → Project settings → API |
| `SUPABASE_SERVICE_ROLE_KEY` | Same page, *service_role* (server only, never in the browser) |
| `TSB_SECRET` | Any long random string; the same value goes in WordPress |
| `WP_URL`, `VITE_WP_URL` | `https://tsbcard.ng` |
| `APP_URL` | `https://tsbcard.vercel.app` |
| `OWNER_EMAIL` | Your sign-in email. Opens `/admin` with every right, including Team |
| `MAIL_DOMAIN`, `MAIL_FROM` | `tsbcard.ng`, `TSB Card <hello@tsbcard.ng>` |
| `RESEND_API_KEY`, `INBOUND_SECRET` | Resend API key; any random string |
| `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS` | An ordinary mailbox (cPanel → Connect Devices), instead of Resend. Sends the app's own emails, sign-in included |
| `VITE_WHATSAPP` | `+2349039498519` |
| `VITE_ADOBE_KIT` (optional) | Adobe Fonts kit for Halyard Display |
| `PAYSTACK_SECRET_KEY` (optional) | Buying coins. Paystack → Settings → API Keys |
| `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` (optional) | Google Calendar + Meet for bookings |
| `GOOGLE_MAIL` (optional) | `on` shows Connect Gmail (send only). Needs the two above, the Gmail API and the `gmail.send` scope |
| `VITE_VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY` (optional) | Phone notifications (`npx web-push generate-vapid-keys`) |
| `CRON_SECRET` (optional) | Protects the daily 7:30 job (visit summary, bill reminders, briefing) |

Step-by-step, non-technical: [HOSTING.md](HOSTING.md).

## Admin

`/admin` (for example tsbcard.vercel.app/admin) is where the TSB team runs the product: Overview, Users & cards (tier, pause, therapy time, pack status), Content (business story videos, lessons, stories and episodes, roles, sponsored posts), Coins, Therapy, Community reports, Affiliates and payouts, and Team. Orders and prices stay in WordPress; Admin links to them.

The owner is `OWNER_EMAIL`. The owner adds team members by email under Team and picks a role: **Admin** (everything but Team), **Content** (Content, Community), **Support** (Users & cards, Therapy, Community) or **Finance** (Coins, Affiliates). They sign in at `/admin` with an emailed code. The server checks the role on every call, and every change is listed under Team → Activity.

## Adding content

**Business stories (videos):** Admin → Content → Video → Add. Choose an upright MP4 (9:16, H.264, 720 × 1280, ideally under 10 MB so it plays smoothly on mobile data, 50 MB at most), and the cover and length fill in by themselves. Only the owner, admins and the Content team can do this; the server, database and storage all refuse everyone else. Published videos show in Discover straight away, newest first; anyone with a shared link can watch at `/s/<id>`. Files live in the Supabase `stories` bucket, which `schema.sql` creates. The first five videos ship with the app in `public/stories`, and `schema.sql` publishes them; edit, hide or delete them in Admin like any other.

**Business news** fetches itself: `/api/site?a=news` reads the public RSS feeds listed in `server/news.ts`, groups headlines about the same event, and is cached for 10 minutes. We show the headline, a short summary, the feed's picture and a link; articles open on the publisher's site. Add or remove a source in that list. The owner, admins and the Content team can also post news by hand in Admin → Content → News: a full article read in the app, or a headline that links to its source. Today's posts show above the fetched headlines, and a pinned post stays at the top.

Lessons, stories, roles and partner messages live in Supabase → Table editor:

- `content`: one row each. `kind` is `lesson`, `story`, `role` or `ad`. Lessons take an `audio_url` (upload the MP3 to Storage → photos) and `meta` like `{"minutes": 12, "chapters": [{"t": "Intro", "at": 0}]}`. Roles take `link` and `meta` `{"org": "…", "place": "…", "type": "Full time"}`. Ads take `partner` and `link`; Pro sees at most two, Premium none.
- `episodes`: for a story, one row per episode (`story_id`, `n`, `title`, `body`). Episodes 1–2 are free, the rest 20 coins each.
- `therapists`: add a psychologist's profile id with their weekly `slots` like `[{"day": 2, "start": "18:00"}]` (1 = Monday), and set `is_therapist` on their profile. Give a cardholder therapy time with `profiles.therapy_minutes` (per month).

The TSB Briefing and The Corner still come from WordPress posts.

## How a card gets switched on

1. A customer pays on tsbcard.ng. WordPress sends the order to `/api/wp` (signed with `TSB_SECRET`).
2. The app makes the pack: one link per card and a welcome code, both derived from the order number, so nothing secret is stored. WordPress keeps them on the order; **Download print file (CSV)** on the order gives the printer every QR link.
3. Every Woo status change (proof sent, printing, shipped, delivered) shows in the app's Orders screen.
4. The customer scans any card in the pack and types the welcome code. That creates the account and the page goes live. Later, the same scan-plus-code signs them in on a new phone; email codes work too.

## Map

```
api/        Vercel functions: card (public page), activate, wp (from WordPress), me, mail, site, n (shared articles and videos),
            event (invites), coins (Paystack), google (Calendar, Connect Gmail), cron (daily 7:30 job)
server/     shared server code: signing, card links, the card page HTML, mail
src/        the app: screens/ (Unlock, Today, Plan, Network, Card, Discover, Me, Private), ui/, lib/
supabase/   schema.sql (tables, row-level security, coins and community rules)
```

Privacy: card pages set no cookies, are not indexed, and record only the district a visit came from.
