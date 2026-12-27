# Deploying VidNest to Cloudflare Workers + Supabase

This app is configured with zero `node:fs` runtime dependencies, Firebase Google Sign-In verification (`identitytoolkit.googleapis.com`) for `/admin`, Supabase PostgreSQL + Storage, and Cloudflare Workers (`@opennextjs/cloudflare`).

## 1. Set up Supabase
1. Create a Supabase project at supabase.com.
2. Open **SQL Editor** and run `supabase/schema.sql` (also copyable inside `/admin` → **Supabase Setup**).
3. Copy your Project URL, `anon` key, and `service_role` key from **Project Settings → API**.

## 2. Configure Firebase Authorized Domains
1. Open **Firebase Console → Authentication → Settings → Authorized domains**.
2. Add your Cloudflare Workers hostname (for example `jilpure.babybloom.workers.dev` or your custom domain) so Google Sign-In works on `/admin`.

## 3. Configure Secrets / Environment Variables in Cloudflare
Set your variables & secrets in **Cloudflare Dashboard → Workers & Pages → Settings → Variables and Secrets** (or via Wrangler):
```bash
npx wrangler secret put NEXT_PUBLIC_SUPABASE_URL
npx wrangler secret put NEXT_PUBLIC_SUPABASE_ANON_KEY
npx wrangler secret put SUPABASE_SERVICE_ROLE_KEY
npx wrangler secret put ADMIN_EMAIL
npx wrangler secret put DOODSTREAM_API_KEY
```
> **Important:** `SUPABASE_SERVICE_ROLE_KEY` and `DOODSTREAM_API_KEY` are server-side secrets only. Do not expose them in `NEXT_PUBLIC_*` variables.

## 4. Clean Build and Deploy (Important!)
Always remove stale `.next` and `.open-next` directories before building so `.open-next/worker.js` and `.open-next/assets/_next/static/*` stay 100% in sync. Deploying mismatched `.open-next/worker.js` and `.open-next/assets` causes 404 errors on `/_next/static/chunks/*` and triggers `"Application error: a client-side exception has occurred"` in the browser.

Run:
```bash
npm run cf:deploy
```
Or manually:
```bash
rm -rf .next .open-next && npx opennextjs-cloudflare build && npx opennextjs-cloudflare deploy
```

If you connect GitHub with **Cloudflare Workers Builds**, set:
- **Build command:** `npm run cf:build`
- **Deploy command:** `npx opennextjs-cloudflare deploy`

Make sure `name` in `wrangler.jsonc` matches your target Worker name in Cloudflare (`jilpure` if deploying to `jilpure.babybloom.workers.dev`).

## 5. How Large Video Uploads Work on Cloudflare
- The admin panel calls `POST /api/admin/upload-url` to verify your Firebase Google Sign-In admin token and generate a short-lived Supabase signed upload URL.
- Your browser uploads MP4/WebM/MOV files **directly to Supabase Storage**, bypassing Cloudflare Workers request body limits.
- Metadata and categories are saved inside your Supabase PostgreSQL database.
