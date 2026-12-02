# TSB Card

The website (WordPress, tsbcard.ng) and the app (PWA on Vercel + Supabase, tsbcard.vercel.app). Setup for the app is in [app/README.md](app/README.md).

```
app/                  The app: PWA, card pages, back end
wordpress/tsb-theme   Hand-built theme, no page builder, no jQuery
wordpress/tsb-core    Plugin: prices & links in one place, order intake into WooCommerce, page setup
```

## Run it locally

```bash
npx @wordpress/env start      # http://localhost:8888  (admin / password)
```

Activating **TSB Core** creates the pages (Home, Cards, Email, The app, Order, Sign in, Affiliates, About, Delivery, Privacy, Terms), sets Home as the front page, and creates the two WooCommerce products. Set permalinks to "Post name".

## Going live

1. Install WooCommerce and the official **Paystack WooCommerce** plugin; add Paystack keys in WooCommerce → Settings → Payments (keys never go in this repo).
2. Upload `tsb-core` and `tsb-theme`, activate both.
3. **Settings → TSB Card**: prices, pack sizes, delivery days, web app URL, the app's shared secret, WhatsApp number, email domain, optional Adobe Fonts kit ID for Halyard Display (falls back to Instrument Sans).

## How it fits together

- **Editing the website on the page**: signed in as an administrator, open any page and press **Edit this page** (top bar, or the pencil button at the bottom left on phones). Click any text to change it, click any image to swap it from the Media Library, and click any button or link to change where it goes (type a page like `/cards/` or a full address, and tick "Open in a new tab" if you want). Then **Save**. Header and footer changes show on every page; the rest on the page you edited. **Appearance → Page edits** lists every change with an Undo. Menus stay in Appearance → Menus; prices, links and footer details in Settings → TSB Card. If the host caches pages, clear the cache after saving (or hook `tsb_edits_saved`).

- **Prices are set once** in Settings → TSB Card. The theme reads them, the Woo products follow them, and the app reads the same values from `GET /wp-json/tsb/v1/catalog`.
- **Ordering**: `/order` is four steps for Premium, three for Pro. It posts to `POST /wp-json/tsb/v1/order`, which creates a pending WooCommerce order (printed details, email handle, brand brief and uploads saved on the order) and sends the customer to Woo's pay page. State survives a refresh.
- **Admin**: each order shows the card details, brand files and a "Send proof on WhatsApp" button. Extra statuses: Proof sent → Changes requested → Approved → Printing → Shipped → Delivered.
- **Email offer**: Pro gets `name@tsbcard.ng` (used in the app, incoming mail forwarded to Gmail/Yahoo, webmail-backed). Premium connects an existing mailbox from any provider and uses `you@theirdomain`. The site only collects the preferred handle; mailbox provisioning belongs to the app/back end.
- **Referrals**: `?ref=HANDLE` sets a 30-day cookie, saved on the order.
- Card pages (`/c/…`) and shared stories (`/n/…`) are served by the app; WordPress redirects those paths to the app (Settings → TSB Card → Web app).
- **App bridge** (`tsb-core/inc/app.php`): paid orders go to the app, which returns the card links and welcome code (kept on the order, with a print CSV). Status changes follow. The app asks for reorder and upgrade orders here, and the account page has *Sign in with the app* (scan a QR code from the app).
