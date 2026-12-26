# Deploying VidNest to Cloudflare Workers + Supabase

This app is configured with zero `node:fs` runtime dependencies, Web Crypto API authentication (`PBKDF2` + `HMAC-SHA256`), and direct browser-to-Supabase Storage signed uploads so it runs cleanly on **Cloudflare Workers**.

## 1. Set up Supabase
1. Create a Supabase project at supabase.com.
2. Open **SQL Editor** and run `supabase/schema.sql` (also copyable inside `/admin` → **Supabase Setup**).
3. Copy your Project URL, `anon` key, and `service_role` key from **Project Settings → API**.

## 2. Install OpenNext Cloudflare adapter (in your local clone)
```bash
npm install --save-dev @opennextjs/cloudflare wrangler
```

Create `open-next.config.ts` in the project root:
```ts
import { defineCloudflareConfig } from "@opennextjs/cloudflare";
export default defineCloudflareConfig();
```

## 3. Configure Secrets in Cloudflare
Set your secrets using Wrangler (never commit real keys):
```bash
npx wrangler secret put NEXT_PUBLIC_SUPABASE_URL
npx wrangler secret put NEXT_PUBLIC_SUPABASE_ANON_KEY
npx wrangler secret put SUPABASE_SERVICE_ROLE_KEY
npx wrangler secret put ADMIN_PASSCODE
npx wrangler secret put SESSION_SECRET
```
> **Important:** Always set `ADMIN_PASSCODE` and a strong random `SESSION_SECRET` (32+ chars) on Cloudflare Workers because Workers isolates do not share in-memory fallback state across regions.

## 4. Build and Deploy
```bash
npx opennextjs-cloudflare build
npx opennextjs-cloudflare deploy
```

## 5. How Large Video Uploads Work on Cloudflare
- The admin panel calls `POST /api/admin/upload-url` to verify your admin session and generate a short-lived Supabase signed upload URL.
- Your browser uploads MP4/WebM/MOV files **directly to Supabase Storage**, bypassing Cloudflare Workers request body limits.
- Metadata is saved inside your Supabase PostgreSQL `videos` table.
