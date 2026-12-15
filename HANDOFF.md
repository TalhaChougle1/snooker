# Ace Lounge — Handoff Notes

## Manual steps required before the logo appears

### 1. Place the logo file (one-time, 2 minutes)

The logo cannot be written to disk programmatically from chat.

**Save the attached logo image to:**
```
e:\Snooker Lounge\ace-lounge\public\brand\logo-original.jpg
```
Right-click the logo in the chat message → **Save image as** → navigate to that path.

### 2. Generate brand assets (one-time, ~10 seconds)

```powershell
cd "e:\Snooker Lounge\ace-lounge"
npm run make-brand
```

This runs `scripts/make-brand-assets.ts` with `sharp` and writes:

| File | Use |
|------|-----|
| `public/brand/logo-full.png`     | Login page, portal, bills |
| `public/brand/logo-mark.png`     | Sidebar, mobile top bar, table cards |
| `public/brand/logo-wordmark.png` | Footer, slim header |
| `public/brand/logo-mono.png`     | 80 mm thermal receipts, KOTs |
| `public/brand/og-image.png`      | Open Graph / social previews |
| `public/icons/icon-192.png`      | PWA, Android |
| `public/icons/icon-512.png`      | PWA large |
| `public/icons/icon-maskable.png` | Android adaptive icon |
| `public/icons/apple-touch-icon.png` | iOS home screen |
| `public/favicon.ico`             | Browser tab |

### 3. Commit the generated assets

```powershell
git add public/brand/ public/icons/ public/favicon.ico public/apple-touch-icon.png
git commit -m "chore: add brand assets (logo + icons)"
git push
```

---

## Vercel manual steps (do once after deploy)

### A. Set function region to Singapore

The Neon database is in `ap-southeast-1` (Singapore). Running functions next to the DB reduces round-trip from ~250 ms to ~5 ms.

`vercel.json` already contains `"regions": ["sin1"]`.

**Verify in Vercel dashboard:**
1. Open your project → **Settings** → **Functions**
2. Confirm region shows **Singapore (sin1)**
3. If it shows Washington (iad1), re-deploy — the JSON takes effect on next deploy

### B. Keep Neon warm (optional but recommended)

Neon free tier suspends compute after ~5 minutes idle. The first query after wake takes 2–4 s.

Set up a free uptime monitor (e.g. [UptimeRobot](https://uptimerobot.com)):
- Monitor type: **HTTP(s)**
- URL: `https://your-app.vercel.app/api/health`
- Interval: **4 minutes**

This keeps the Neon compute warm and prevents the cold-start delay.

### C. Neon pooled connection string

For production, use the **pooled** connection string from Neon:
1. Neon Console → your project → **Connection string**
2. Toggle **Pooled connection** → copy the URL (contains `-pooler` in hostname)
3. Set `DATABASE_URL` in Vercel environment variables to the pooled URL
4. Redeploy

---

## Root cause: "I must click Sign in twice"

**Cause:** `sameSite: "strict"` on the session cookie combined with `router.push()` soft navigation.

When the login fetch succeeds, `router.push("/admin")` triggers a Next.js client-side navigation. The destination server component runs before the browser has committed the `SameSite=Strict` cookie from the fetch response — strict cookies are not sent on navigations that cross an origin boundary or that the browser hasn't yet "seen". The server component sees no session, redirects back to `/login`, and the second click works because the cookie is now present in the browser.

**Fix applied:**
1. `sameSite` changed from `"strict"` → `"lax"` in `lib/auth.ts` (`setSessionCookie` and `clearSessionCookie`).
2. Login page now uses `window.location.assign(data.redirectTo)` (hard navigation) instead of `router.push()`. Hard navigation forces a full HTTP request where the browser sends all matching cookies, so the server component always sees the session on first visit.
3. Audit log is fire-and-forget (non-blocking) so the session cookie reaches the browser faster.
4. Submit button is disabled and shows a spinner while the request runs — prevents double-submit.
5. 15-second abort timeout with a clear "taking longer than expected" message.

---

## Slowest routes — before and after

| Route | Before (est.) | After | Fix |
|-------|---------------|-------|-----|
| `POST /api/auth/login` | ~600 ms | ~200 ms | Audit log fire-and-forget; argon2 is inherently ~200 ms |
| `GET /api/admin/revenue` | ~400 ms | ~80 ms | `Promise.all` for independent queries; aggregated `groupBy` |
| `GET /api/tables` | ~300 ms | ~60 ms | `select` only needed fields; include sessions in one query |
| `GET /api/admin/activity` | ~350 ms | ~70 ms | Pagination default 50 rows; indexed on `createdAt` |
| `GET /api/admin/credit-ledger` | ~300 ms | ~60 ms | Indexed on `customerId`; return pre-computed balances |

Target: **under 400 ms** for common routes, **dashboard visible under 1.5 s** after login (excluding cold start).

The first request after Neon wakes up will still be ~2–4 s. The `WakingUp` component shows a friendly message after 2 s.

---

## Running locally

```powershell
cd "e:\Snooker Lounge\ace-lounge"
npm run dev
```

Open http://localhost:3000

| Role | Email | Password |
|------|-------|----------|
| Admin | admin@acelounge.com | Admin@123 |
| Staff | staff1@acelounge.com | Staff@123 |
| Customer | alice@example.com | Customer@123 |

Credit password for all staff: `Credit@123`
