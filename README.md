# LIBAAS: Pakistani fashion store with virtual try-on

Next.js 16 (App Router) · Tailwind CSS v4 · Bodoni Moda + Jost fonts · GSAP + ScrollTrigger · Zustand · MediaPipe Pose (in-browser)

## Run it

```bash
npm install
npm run dev        # http://localhost:3000
# or production
npm run build && npm start
```

- Store: `/`  ·  Try-on studio: `/try-on`  ·  Admin: `/admin` (demo login **admin@libaas.pk / admin123**)
- Demo customer: **ayesha.khan@example.com / demo**
- Coupons: `WELCOME10`, `EID2026`, `FLAT1000`, `FREESHIP`
- Camera needs HTTPS or `localhost`.

## What's included

**Storefront.** Animated home page (split-text reveals, magnetic buttons, parallax hero, pinned horizontal rail, mask reveals, marquees, counters, tilt cards). Mega menu, instant search (Ctrl/Cmd+K), catalogue with URL-synced filters (category, size, colour, price, fabric, stock) and sorting. Product pages have a zoom gallery, size guide and fit finder, stock urgency, a delivery estimate by city, reviews with a fit meter, related and recently viewed items, and JSON-LD. Also: cart drawer with a free-shipping progress bar, wishlist, coupons, guest or account checkout, order confirmation, order tracking timeline, customer accounts with order history, help pages, a WhatsApp button and a mobile sticky add-to-bag bar.

**Virtual try-on** (`src/components/tryon`). When a shopper taps *Try it on*, a side panel opens with their camera. MediaPipe Pose Landmarker runs fully on the device (WASM and model are served from `/public`, so nothing is uploaded). Shoulders, hips and ankles are mapped onto the garment's body anchors and the garment is drawn over the mirrored feed, with smoothing, size/position/opacity controls, manual drag placement, photo upload, colour and size switching, add to bag and snapshot download.

**Payments** (`src/app/api/payments`). Cash on Delivery, cards via Stripe Checkout (with a webhook route), JazzCash and Easypaisa hosted-checkout request signing, and bank transfer. Without keys, everything runs in demo mode.

**Admin** (`/admin`). Dashboard KPIs and revenue chart; orders (status tabs, search, bulk status, courier and tracking, mark paid or refund, history, CSV export); products (create, edit, duplicate, delete, colours, sizes, stock, photo URLs, live try-on preview); inventory per size; customers (segments, blocking); discounts; review moderation; analytics (by category, city, payment, status, best sellers); settings (shipping rates, payment toggles, announcement, demo reset).

## Data and going to production

This build keeps all data in the browser (localStorage via Zustand, `src/lib/store.ts`) so it runs with zero backend. Admin changes show up in the storefront in the same browser. For production, move the store actions to a database (for example Postgres with Prisma or Drizzle) behind Route Handlers or Server Actions. Also add real auth (Auth.js or Clerk, plus hashed passwords and admin roles), wire the Stripe webhook to mark orders paid, and use real product photography (`images` field) alongside the generated garment art, which the try-on uses as its overlay.

## Photos

Product photos are free-to-use images from [Unsplash](https://unsplash.com/license), loaded from `images.unsplash.com` (see `src/lib/photos.ts`). If a photo can't load, the store shows generated garment artwork instead. Swap in your own product photography per product from **Admin → Products → Photo URLs**.
