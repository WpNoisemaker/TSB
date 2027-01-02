# Putting TSB Card live

This guide takes you from the code to a working app at **tsbcard.vercel.app**, linked to **tsbcard.ng**.

> **Changing the app's address later** (for example to app.tsbcard.ng): set `APP_URL` in Vercel, the Supabase **Site URL**, and **Web app** in WordPress → Settings → TSB Card to the new address, then redeploy. New cards print with the new address. Keep the old Vercel address attached to the project so cards that are already printed keep working. You don't need to write any code. Plan on about an hour the first time. You can do the steps marked *optional* later. Until then, those features say "not switched on yet" in the app.

**Keep these private:** every key and secret in this guide. Paste them only where a step tells you to, never in a chat or an email.

## What you need

| Account | What it's for | Cost to start |
| --- | --- | --- |
| GitHub (you have it) | Where the code lives | Free |
| [Supabase](https://supabase.com) | Database and sign-in | Free plan |
| [Vercel](https://vercel.com) | Hosts the app | Free (Hobby) plan |
| [Resend](https://resend.com) | Sends and receives email | Free up to 3,000 emails/month |
| Your domain registrar (where tsbcard.ng is managed) | Points app.tsbcard.ng at Vercel and sets up email | — |
| Paystack (you have it for the website) | *Optional:* selling coins in the app | Per transaction |
| [Google Cloud](https://console.cloud.google.com) | *Optional:* Google Calendar and Meet for bookings | Free |

Make one long random password now and save it in your password manager as **TSB_SECRET**: 40 or more letters and numbers. Make two more the same way and call them **INBOUND_SECRET** and **CRON_SECRET**.

---

## 1. Merge the code

On GitHub, open the pull request **"TSB Card app (PWA) and the website bridge"** and press **Merge**.

## 2. Supabase: the database

1. Sign in at supabase.com and click **New project**.
   - Name it `tsb-card`.
   - Pick a strong database password and save it.
   - For **Region**, choose **West EU (London)**. It's the closest to Nigeria.
2. When the project is ready, open **SQL Editor** and click **New query**. On GitHub, open the file `app/supabase/schema.sql` and press the copy button. Paste it into the editor and click **Run**. It should finish with "Success". You can run it again later without harm.
3. Go to **Project Settings → API** and copy these three values into a note:
   - **Project URL**
   - **anon public** key
   - **service_role** key (keep this one secret)
4. Go to **Authentication → URL Configuration** and set **Site URL** to `https://tsbcard.vercel.app`.
   On the same page, under **Redirect URLs**, add `https://tsbcard.vercel.app/**`. If Site URL is left at `http://localhost:3000`, links in Supabase's own emails open that address and fail.

You don't need to edit Supabase's email templates. The app writes its own branded sign-in email as soon as it can send mail (step 5). Until then, Supabase sends its plain one.

## 3. Vercel: the app

1. Sign in at vercel.com with GitHub. Click **Add New → Project**, find the **TSB** repository, and click **Import**.
2. Next to **Root Directory**, click **Edit**, choose `app`, and continue. Vercel sees that it's a Vite app.
3. Open **Environment Variables** and add each of these (name on the left, value on the right):

   | Name | Value |
   | --- | --- |
   | `VITE_SUPABASE_URL` | Supabase Project URL |
   | `VITE_SUPABASE_ANON_KEY` | Supabase anon public key |
   | `SUPABASE_SERVICE_ROLE_KEY` | Supabase service_role key |
   | `TSB_SECRET` | your TSB_SECRET |
   | `INBOUND_SECRET` | your INBOUND_SECRET |
   | `CRON_SECRET` | your CRON_SECRET |
   | `WP_URL` | `https://tsbcard.ng` |
   | `VITE_WP_URL` | `https://tsbcard.ng` |
   | `APP_URL` | `https://tsbcard.vercel.app` |
   | `OWNER_EMAIL` | the email you sign in with. It opens the admin area |
   | `MAIL_DOMAIN` | `tsbcard.ng` |
   | `MAIL_FROM` | `TSB Card <hello@tsbcard.ng>` |
   | `VITE_WHATSAPP` | `+2349039498519` |
   | `RESEND_API_KEY` | from step 5, if you use Resend (you can add it after the first deploy) |

4. Click **Deploy**. After a minute or two you get a link like `tsb-card.vercel.app`. Open it on your phone. The welcome screen should appear without the gold DEMO badge.

Whenever you change a variable later, go to **Deployments**, open the menu (⋯) on the latest one, and click **Redeploy**.

## 4. Optional, later: point app.tsbcard.ng at the app

1. In Vercel, open the project and go to **Settings → Domains**. Add `app.tsbcard.ng`. Vercel shows you a **CNAME** record, usually `cname.vercel-dns.com`.
2. Go to wherever tsbcard.ng's DNS is managed (your registrar, cPanel, or Cloudflare) and add:
   - Type `CNAME`
   - Name `app`
   - Value `cname.vercel-dns.com`

   If you use Cloudflare, set the cloud icon to grey (DNS only).
3. Wait until Vercel shows a green tick, usually within 30 minutes. The app is now at **https://tsbcard.vercel.app**.

## 5. Email: Resend for sending, and name@tsbcard.ng for receiving

**Sending (needed).** Choose **one**:

**A. A mailbox you already have, for example in cPanel (quickest, no new account).**

1. In cPanel, go to **Email Accounts**, create a mailbox such as `hello@yourdomain`, and open **Connect Devices** to see its outgoing server and port.
2. In Vercel, add `SMTP_HOST` (the outgoing server), `SMTP_PORT` (`465`), `SMTP_USER` (the full mailbox address) and `SMTP_PASS` (its password, marked Secret).
3. Redeploy. Every email the app sends, including sign-in emails, now comes from that mailbox with the TSB design.

Pro cardholders can't send as name@tsbcard.ng this way. That needs option B, which takes over from the mailbox once its key is added.

**B. Resend (needed for name@tsbcard.ng addresses, and needs that domain):**

1. In Resend, go to **Domains → Add domain** and enter `tsbcard.ng`. Resend lists about four DNS records (MX, TXT and DKIM) for a `send` subdomain. Add each one at your DNS host exactly as shown. They don't touch your existing email.
2. Click **Verify** in Resend. Once it says Verified, go to **API Keys → Create**, choose **Full access**, and copy the key.
3. Put the key in Vercel as `RESEND_API_KEY` and redeploy.

**Receiving mail for Pro addresses like bello@tsbcard.ng.** Choose **one** of these:

- **A. You don't use tsbcard.ng mailboxes anywhere else (simplest).**
  1. In Resend, open **Receiving** and add `tsbcard.ng`.
  2. Change the domain's **MX** record to the one Resend gives you.
  3. Add a webhook for received emails pointing to `https://tsbcard.vercel.app/api/mail?a=inbound&key=YOUR_INBOUND_SECRET`.
- **B. You already have webmail on tsbcard.ng, for example in cPanel (keeps it working).**
  1. Leave your MX record as it is.
  2. In Resend Receiving, add the subdomain `in.tsbcard.ng` and its MX record, with the same webhook as in option A.
  3. In cPanel, go to **Email → Default Address** (catch-all) and forward unknown addresses to `inbox@in.tsbcard.ng`.

  Your real mailboxes keep working. Any `name@tsbcard.ng` that isn't a real mailbox goes to the app.

Each cardholder sets their own forwarding to Gmail or Yahoo in the app under **Me → Email**. Premium cardholders can connect their own email there instead: they type the address, then its password or a code we email them. Nobody is asked for server details. Gmail, Google Workspace, Outlook, Microsoft 365, Yahoo and iCloud addresses always use the code; their emails go out through TSB under the cardholder's name, and replies go to the cardholder's own inbox. Turning on **Connect Gmail** (see Optional features) lets Google addresses send as themselves instead.

## 6. Connect the website

1. Upload the updated **tsb-core** plugin from `wordpress/tsb-core` the same way you installed it before: zip the folder, then **Plugins → Add New → Upload**. Choose **Replace current with uploaded**.
2. In WordPress, open **Settings → TSB Card**:
   - Check that **Web app** is `https://tsbcard.vercel.app`.
   - Under **App connection**, paste your **TSB_SECRET** and save.
3. Test it. Place a Pro order with Paystack test mode on, and mark it paid. On the order page in WooCommerce you should see a **welcome code** and a **Download print file (CSV)** button. If you see "Not in the app yet", click **Send to the app**.

The CSV has one QR link per card. Give it to the printer. The welcome code goes inside the scented pack with the tsb oil bottle.

## 7. Make yourself the first cardholder

1. Scan any card from the test order with your phone camera, or open one of the CSV links.
2. Tap **Set up my card** and enter the welcome code.
3. Finish your page.

On the phone, tap Share, then **Add to Home Screen**, so the app opens like any other app.

---

## Optional features

**Selling coins (Paystack)**
1. In Paystack, go to **Settings → API Keys & Webhooks** and copy the **Secret key**. Add it to Vercel as `PAYSTACK_SECRET_KEY`.
2. On the same page, set the webhook URL to `https://tsbcard.vercel.app/api/coins?a=hook`.
3. Redeploy.

The bundles are 200, 1,100, 2,400 and 5,000 coins for ₦1,000, ₦5,000, ₦10,000 and ₦20,000. To change them, ask for an edit to `app/api/coins.ts`.

**Google Calendar and Meet**
1. In Google Cloud Console, create a project named "TSB Card".
2. Go to **APIs & Services**:
   - Enable the **Google Calendar API**.
   - Open **OAuth consent screen**, choose External, enter the app name and support email, and add the scopes `calendar.events` and `calendar.freebusy`.
   - Open **Credentials → Create credentials → OAuth client ID** and choose **Web application**. Set **Authorized redirect URI** to `https://tsbcard.vercel.app/api/google?a=callback`.
3. Copy the Client ID and Client secret into Vercel as `GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_SECRET`, then redeploy.

Cardholders connect under **Me → Connected accounts**. Until Google verifies the app, which takes a few weeks, only people you add as test users on the consent screen can connect. Add yourself first.

**Connect Gmail (Premium members send from their own Gmail or Google company address)**

It uses the same Google project and keys as Google Calendar above. If you haven't made them yet, do steps 1 and 3 above, and create the OAuth client with the same redirect URI.

1. In Google Cloud Console, open **APIs & Services → Library**, search **Gmail API** and click **Enable**.
2. Open **Google Auth Platform → Data Access → Add or remove scopes** and add `https://www.googleapis.com/auth/gmail.send`. Save. Add no other Gmail scope: this one can only send, and needs no paid security audit.
3. Open **Audience**. While the status is *Testing*, add your own Gmail under **Test users**.
4. In Vercel, add `GOOGLE_MAIL` = `on` and redeploy. Open **Me → Email** in the app on a Premium account, tap **Connect Gmail** and send yourself an email. In *Testing*, Google disconnects everyone after 7 days.
5. Put this on your website's **Privacy** page, and make sure the home page links to it:

   > If you connect Gmail, TSB stores your email address and an encrypted permission from Google that lets us send the emails you write in the TSB App. We can't read, search or delete anything in your Gmail. We never use Google data for advertising, sell it, or share it with anyone else. Disconnect under Me → Email, or at myaccount.google.com/permissions, at any time. TSB's use of information received from Google APIs follows the Google API Services User Data Policy, including the Limited Use requirements.

6. In **Branding**, enter the app name, support email, home page `https://tsbcard.ng` and privacy page. Under authorized domains, add `tsbcard.ng` and `tsbcard.vercel.app`. Both must be verified in [Google Search Console](https://search.google.com/search-console) with the same Google account. For `tsbcard.vercel.app`, pick *URL prefix* and *HTML file*; that file goes in the `app/public` folder.
7. In **Audience**, click **Publish app**, then submit for verification. Google asks why you need the permission ("Members send emails they write in the app from their own address") and for a short screen recording of connecting Gmail and sending an email.

Until Google approves it, members see an "unverified app" warning and only 100 people can connect in total, so set `GOOGLE_MAIL` to `off` until then if you don't want members to see it. Members whose Gmail isn't connected keep using the emailed code.

**Phone notifications**
1. Notifications need two matching keys, called VAPID keys. On any computer with Node.js installed, open a terminal and run `npx web-push generate-vapid-keys`. It prints a Public Key and a Private Key. A developer can do this for you in a minute. Keep the private key secret like the others.
2. Add them to Vercel as `VITE_VAPID_PUBLIC_KEY` and `VAPID_PRIVATE_KEY`, then redeploy.

Cardholders turn notifications on under **Me → Notifications**. On iPhone, the app must be added to the Home Screen first.

**The daily 7:30 job.** This sends the visit summary, bill reminders and the morning briefing. It's already scheduled in `vercel.json` and needs only `CRON_SECRET`. It runs on the free plan.

## Admin

The admin area is at **tsbcard.vercel.app/admin** (or **app.tsbcard.ng/admin** once the domain is pointed). Whoever signs in with the email that matches `OWNER_EMAIL` gets full access — every screen, including **Team**.

The sign-in screen offers two ways in:

- **Email + password** — for the owner. No inbox needed.
- **Email me a code** — a code emailed to you, for team members who have no password. The owner can use this too.

**Setting up your owner login (first time):**

1. In Vercel, make sure `OWNER_EMAIL` is set to the email you want to own the admin area, and redeploy if you just changed it.
2. Create the owner account, pre-verified and with a password. A developer runs this once from the `app` folder, with the project's Supabase values in the shell:

   ```
   node scripts/make-owner.mjs you@example.com 'a-long-password'
   ```

   It creates the account already confirmed (no email link to click) and sets the password. Safe to run again to change the password.
3. Open **/admin**, enter the email and password, and press **Sign in**.

No-password alternative: run step 2 without the password, or in Supabase go to **Authentication → Users → Add user**, enter the email, tick **Auto Confirm User**, and save. Then sign in with **Email me a code**. (Done this way, there's no cardholder profile — see the note below if you want the account to use the app too.)

From here you can manage members, cards, content, coins, therapy, Community reports and affiliate payouts, and add team members under **Team**. Each role only sees its own screens; the owner sees them all.

**Using the app as a normal member.** The same account is also a cardholder: the `make-owner.mjs` script gives it a profile, so signing in opens the app itself (Today, Network, Card, Discover, Me) like any member — the sign-in session is shared between `/admin` and the app. Edit your name and details under **Me**. (If you set the account up by hand in Supabase instead of the script, add a row to the `profiles` table with your account's `id` to get this.)

## Adding content

The easiest way is **Admin → Content** and **Admin → Therapy**. You can still use **Supabase → Table Editor**:

- **Lessons, stories, roles and partner messages** go in the `content` table. `app/README.md` explains each field.
- **Story episodes** go in the `episodes` table.
- **Therapists** go in the `therapists` table. Set `is_therapist` on their profile.
- **Therapist times** are set in **Admin → Therapy**: weekly times, one-off times on specific dates, and days off (Lagos time). Members can only book a time the therapist offers.
- **Monthly therapy time** is `profiles.therapy_minutes`. For example, `120` is 2 hours.

News and The Corner still come from WordPress posts.

## If something isn't working

- **The app still shows DEMO.** The Supabase variables are missing or misspelled in Vercel. Fix them and redeploy.
- **The order has no welcome code.** The TSB_SECRET in WordPress and in Vercel don't match exactly. You can also click **Send to the app** on the order.
- **Sign-in emails don't arrive.** Check the `SMTP_` values in Vercel, or with Resend, that the domain shows as Verified (step 5). If the email is plain and its link goes to localhost, the app has no mail service yet, and Supabase's **Site URL** is still the default (step 2, item 4).
- **Mail to name@tsbcard.ng doesn't reach the app.** Check that the webhook URL in Resend ends with your exact INBOUND_SECRET.
