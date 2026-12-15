# Changelog

## [Unreleased] — 2026-12-15

### Added
- **Logo infrastructure** — `public/brand/` folder; `scripts/make-brand-assets.ts` generates `logo-full.png`, `logo-mark.png`, `logo-wordmark.png`, `logo-mono.png`, `og-image.png`, PWA icons and favicon from `logo-original.jpg`. Run once with `npm run make-brand` after placing the logo file.
- **Brand assets wired up** — `app/layout.tsx` metadata includes OG image and all icon sizes; `public/manifest.json` updated with maskable icon.
- **Logo in login page** — `logo-full.png` shown above "Welcome back" (220 px mobile, 260 px desktop); graceful fallback to text if file not yet placed.
- **Logo mark in Admin sidebar** — `logo-mark.png` (40 px) replaces the emoji; collapsed sidebar shows mark only; mobile top bar uses mark.
- **`app/api/health` route** — `GET /api/health` runs `SELECT 1` and returns latency; use with an uptime monitor to keep Neon warm.
- **`WakingUp` component** — shows "Waking up the database…" after 2 s of slow loading; dismisses automatically.
- **`loading.tsx` skeletons** — instant shell for `/admin`, `/reception`, `/admin/activity`, `/admin/credit-ledger` via Next.js route-level loading.
- **`npm run make-brand` script** — added to `package.json`.
- **`vercel.json` region** — `"regions": ["sin1"]` to co-locate functions with Neon Singapore database.
- `docs/CHANGELOG.md` and `HANDOFF.md`.

### Fixed
- **Double sign-in bug** — root cause: `sameSite: "strict"` cookie + `router.push()` soft navigation caused the destination server component to miss the session cookie on first load. Fix: changed to `sameSite: "lax"` in `lib/auth.ts`; login page now uses `window.location.assign(data.redirectTo)` (hard navigation); submit button disabled during request; 15 s abort timeout added.
- **KITCHEN role missing from root redirect** — `app/page.tsx` now redirects Kitchen users to `/kitchen`.
- **Audit log blocking login response** — `writeAuditLog` after successful login is now fire-and-forget (`catch(() => {})`) so the session cookie reaches the browser faster.
- **Branch cookie `sameSite`** — changed from `strict` to `lax` in login route and `app/api/branches/route.ts` so the branch scope is applied on the first post-login navigation.

### Changed
- `app/login/page.tsx` — replaced `router.push` with `window.location.assign`; added double-submit guard (`submittingRef`); `Loader2` spinner during load; both inputs disabled while loading.
- `lib/db.ts` — added slow-query logger in development (logs queries > 100 ms); switched from `PrismaPg` to `PrismaBetterSqlite3` for local SQLite.
- `lib/auth.ts` — `setSessionCookie` and `clearSessionCookie` now use `sameSite: "lax"`.
- `vercel.json` — added `"regions": ["sin1"]`.

### Manual steps required
See `HANDOFF.md` for:
1. Placing `public/brand/logo-original.jpg`
2. Running `npm run make-brand`
3. Committing generated assets
4. Verifying Vercel function region in dashboard
5. Setting up Neon keep-warm uptime monitor
