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
5. Go to **Authentication → Email Templates → Magic Link** and replace the message with:
   `Your TSB App sign-in code is {{ .Token }}. It works for 1 hour.`
6. Supabase's built-in email only sends a few messages an hour, so send sign-in emails through Resend instead. Go to **Authentication → SMTP Settings** and switch on **Custom SMTP**. Set:
   - Host: `smtp.resend.com`
   - Port: `465`
   - Username: `resend`
   - Password: your Resend API key (you'll make it in step 4)
   - Sender: `hello@tsbcard.ng`, name `TSB Card`

   You can come back to this after step 4.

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
   | `RESEND_API_KEY` | from step 4 (you can add it after the first deploy) |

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

**Sending (needed):**

1. In Resend, go to **Domains → Add domain** and enter `tsbcard.ng`. Resend lists about four DNS records (MX, TXT and DKIM) for a `send` subdomain. Add each one at your DNS host exactly as shown. They don't touch your existing email.
2. Click **Verify** in Resend. Once it says Verified, go to **API Keys → Create**, choose **Full access**, and copy the key.
3. Put the key in Vercel as `RESEND_API_KEY` and redeploy. Also use it as the SMTP password in Supabase (step 2, item 6).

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

Each cardholder sets their own forwarding to Gmail or Yahoo in the app under **Me → Email**. Premium cardholders can connect their own mailbox there instead.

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

**Phone notifications**
1. Notifications need two matching keys, called VAPID keys. On any computer with Node.js installed, open a terminal and run `npx web-push generate-vapid-keys`. It prints a Public Key and a Private Key. A developer can do this for you in a minute. Keep the private key secret like the others.
2. Add them to Vercel as `VITE_VAPID_PUBLIC_KEY` and `VAPID_PRIVATE_KEY`, then redeploy.

Cardholders turn notifications on under **Me → Notifications**. On iPhone, the app must be added to the Home Screen first.

**The daily 7:30 job.** This sends the visit summary, bill reminders and the morning briefing. It's already scheduled in `vercel.json` and needs only `CRON_SECRET`. It runs on the free plan.

## Business phone line (Premium)

Each Premium member can get a Nigerian business number with a greeting, business hours, forwarding, a call queue with hold music, recordings (kept 90 days), transcripts, voicemail, a caller menu (“press 1 for sales”) and Smart Analytics. Numbers come from **Africa's Talking**, which sells Nigerian numbers with programmable voice (about ₦7,000 + VAT a month per number, ₦6,000 set-up on MTN; incoming calls about ₦5 a minute, outgoing ₦15 to ₦20). Twilio doesn't sell Nigerian numbers.

1. Make an account at [africastalking.com](https://account.africastalking.com), create a live app, and add credit.
2. Buy numbers: **Voice → Phone numbers → Request a number** (Nigeria). Their team may ask for your CAC documents.
3. In Vercel add `PHONE_WEBHOOK_KEY` (any long random string), plus `AT_USERNAME` (your app's username) and `AT_API_KEY` (Settings → API key) for “Call back” from the app. Redeploy.
4. Open **TSB Admin → Phone numbers**, paste the numbers, and copy the callback URL shown there into each number in Africa's Talking (**Voice → Phone numbers → Actions → Callback**).
5. Assign a number to a Premium member. Their profile phone becomes the first forwarding number, and they get a notification.

Optional:
- **Transcripts:** `OPENAI_API_KEY` from [platform.openai.com](https://platform.openai.com/api-keys). Without it, calls are still recorded.
- **“What callers want” in Smart Analytics:** `ANTHROPIC_API_KEY` from [console.anthropic.com](https://console.anthropic.com). Without it, the rest of Smart Analytics still works.

**Price.** The whole line is free for 30 days from a member's first number, then ₦25,000 a month, paid in coins (5,625 coins at the best bundle rate; a Premium member earns about 450 coins a month, so most will buy coins). The naira price and free days come from the TSB prices (`catalog.phone`: `price`, `trial_days`); the app turns the price into coins at the best bundle rate. If the catalog has no phone price, the `coin_rules` fallbacks `phone_line_coins`, `phone_line_trial_days` and `phone_line_days` apply. An unpaid or suspended line refuses calls but keeps its number, settings and history. In Admin → Phone numbers the team can edit any member's greeting, menu, hours and forwarding, add or remove paid days, and suspend or resume a line. Recordings older than 90 days are deleted by the daily job; the call and its transcript stay in the history.

To pick up a caller who's on hold, the member calls their own business number from a forwarding phone.

## Admin

Open **tsbcard.vercel.app/admin** and sign in with your `OWNER_EMAIL`. From there you can manage members, cards, content, coins, therapy, Community reports and affiliate payouts, and add team members under **Team**. Each role only sees its own screens.

## Adding content

The easiest way is **Admin → Content** and **Admin → Therapy**. You can still use **Supabase → Table Editor**:

- **Lessons, stories, roles and partner messages** go in the `content` table. `app/README.md` explains each field.
- **Story episodes** go in the `episodes` table.
- **Therapists** go in the `therapists` table. Set `is_therapist` on their profile.
- **Monthly therapy time** is `profiles.therapy_minutes`. For example, `120` is 2 hours.

News and The Corner still come from WordPress posts.

## If something isn't working

- **The app still shows DEMO.** The Supabase variables are missing or misspelled in Vercel. Fix them and redeploy.
- **The order has no welcome code.** The TSB_SECRET in WordPress and in Vercel don't match exactly. You can also click **Send to the app** on the order.
- **Sign-in emails don't arrive.** Finish the Custom SMTP settings in Supabase (step 2, item 6) and check that Resend shows the domain as Verified.
- **Mail to name@tsbcard.ng doesn't reach the app.** Check that the webhook URL in Resend ends with your exact INBOUND_SECRET.
