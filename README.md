# JF-Management

Next.js app for PM site planning, field work, sites, schedule, history, and reports.

## Local development

```bash
npm install
cp .env.example .env.local   # then fill in Supabase keys
npm run dev
```

Open **http://localhost:3000** (avoid mixing `127.0.0.1` and `localhost` during dev).

## Environment variables

| Variable | Required |
|----------|----------|
| `NEXT_PUBLIC_SUPABASE_URL` | yes |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | yes |
| `SUPABASE_SECRET_KEY` | yes (server only) |
| `NEXT_PUBLIC_APP_URL` | production (e.g. `https://jf-management.onrender.com`) |
| `CRON_SECRET` | optional — protects `/api/cron/*` in production |

See `.env.example`. After changes, restart dev server. Check DB: `GET /api/db/health` → `"ok": true`.

## Supabase

1. Run `supabase/schema.sql` and `supabase/user_access.sql` in the SQL editor.
2. Create users in Authentication; set `full_name` in user metadata when needed.
3. First Google sign-in stays **pending** until you set `user_access.status = 'approved'`.

### Keep Supabase awake (free tier)

Inactive projects can pause. This repo pings the database about **every 2 days** via GitHub Actions (`scripts/supabase-keepalive.mjs` — `select id limit 1` on `sites`).

**GitHub → Settings → Secrets and variables → Actions** add:

| Secret | Value |
|--------|--------|
| `SUPABASE_URL` | Same as `NEXT_PUBLIC_SUPABASE_URL` |
| `SUPABASE_SECRET_KEY` | Service role / secret key |

Optional publishable key secret if you prefer not to store the service role in Actions: `SUPABASE_PUBLISHABLE_KEY`.

Manual test: `npm run keepalive:supabase` (reads `.env.local`).  
Scheduled workflow: `.github/workflows/supabase-keepalive.yml` (Mon/Wed/Fri 03:15 UTC). Use **Actions → Supabase keep-alive → Run workflow** once after adding secrets.

**Production HTTP cron** (Render cron job, UptimeRobot, etc.):

```bash
curl -fsS -H "Authorization: Bearer $CRON_SECRET" \
  "https://jf-management.onrender.com/api/cron/supabase-keepalive"
```

Set `CRON_SECRET` in Render env; without it the route returns 401 in production.

### PM photos (Supabase Storage hot cache)

1. In Supabase SQL editor, run the storage bucket block at the end of `supabase/schema.sql` (`pm-photo-hot` bucket) if the project already existed before this change.
2. PM photo uploads go to **Supabase Storage** (hot cache) only — print/export PDF from the report screens uses the browser print dialog; no Google Drive upload.

**Hot cache:** keeps the latest photos per site. When a site is photographed again on another PM job, older hot files for that site are removed from storage (job records may keep inline thumbnails if already saved).

## Deploy (Render)

1. Connect repo `Reviver123456/JF-Management` on [Render](https://render.com).
2. Build: `npm install && npm run check:env && npm run build` — start: `npm start`.
3. Set the env vars above; **`NEXT_PUBLIC_APP_URL`** must match your Render URL.
4. Redeploy after env or auth changes.

### Google login

**Supabase → URL Configuration**

- Site URL: `https://jf-management.onrender.com`
- Redirect URLs: `https://jf-management.onrender.com/auth/callback`, `http://localhost:3000/auth/callback`

Google sign-in starts at **`/auth/google`** (server-side) so the OAuth `redirect_to` always matches Render, even if a build accidentally baked in `localhost`.

**Google Cloud → OAuth client**

- **JavaScript origins:** `https://jf-management.onrender.com`, `http://localhost:3000`
- **Redirect URIs (only):** `https://<project-ref>.supabase.co/auth/v1/callback` — do not list bare `http://localhost:3000` here.

## Scripts

```bash
npm run verify    # unit tests + typecheck
npm run build
npm run lint
npm run clean     # remove .next build output
npm run fresh     # clean + verify + build
```

## ล้างแคช

- **แอป:** ออกจากระบบ (ล้าง cookie / session / cache ข้อมูล)
- **เครื่อง dev:** `npm run clean` แล้วรัน `npm run dev` ใหม่
- **Production:** Incognito หรือ hard refresh หลัง deploy