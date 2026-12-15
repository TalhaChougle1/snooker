# HANDOFF.md

Last verified: 2026-12-14
Last updated: 2026-12-14
Repository root: `E:\Snooker Lounge\ace-lounge`
Git repository: yes, nested in `ace-lounge`; branch name is UNKNOWN — run `git branch --show-current`.

## 1. PROJECT SUMMARY

The Ace Lounge is a client-demo snooker lounge management application for reception staff, kitchen staff, customers, and a super admin. The goal is to demonstrate table operations, timing, billing, credit, bookings, memberships, food, inventory, staff, reports, and customer self-service in an end-to-end local demo.

Demo boundaries:
- Payments use `mockPaymentProvider`: success is simulated and provider references are fake. QR UPI links/QR rendering are local/demo output; no real gateway settlement occurs.
- Table lights use `simulatorDevice` and a UI light state. No real IoT relay.
- SMS is not implemented as a real integration. Confirmation of SMS status is UNKNOWN; search `SMS` and integration folders.
- Printers are browser print views (`lib/integrations/print.ts`) and thermal/A4 HTML. There is no production printer/SMS hardware service.
- WhatsApp is a share link, not a server integration.

## 2. TECH STACK AND RUN INSTRUCTIONS

- Next.js 16.5.1 App Router, React 19.3.1, TypeScript 5, Tailwind CSS 4.3.3.
- Prisma 7.10.1 ORM; SQLite `prisma/dev.db`. PostgreSQL is a documented production target, not configured here.
- Zod 4.6.7, argon2 0.45.2, date-fns/date-fns-tz, Recharts, Lucide, QRCode, PWA plugin, Vitest 5.1.2, Playwright 1.66.0.
- Package manager: npm; Node requirement in README is Node >=18/npm >=9.

Install and seed:
```powershell
cd "E:\Snooker Lounge\ace-lounge"
npm install
npm run db:setup
npm run seed
npm run dev
```

Open `http://localhost:3000`.

Useful commands:
```powershell
npm run dev
npm run db:migrate
npm run db:seed
npm run db:setup
npm run db:reset
npm run test:unit
npm run test:e2e
npm run test:readability
npm run lint
npm run build
npm start
npm run seed
```

Environment names only: `DATABASE_URL`, `SESSION_SECRET`, `SESSION_IDLE_MINUTES_STAFF`, `SESSION_IDLE_HOURS_CUSTOMER`, `PAYMENT_PROVIDER`, `TABLE_DEVICE`, `DEMO_MODE`, `NEXT_PUBLIC_APP_URL`, `NODE_ENV`, plus `UPI_VPA` when used. See `.env.example`; do not copy `.env.local` or secrets into docs.

Demo mode: set `DEMO_MODE=true` for 60x timers. Use `PAYMENT_PROVIDER=mock` and `TABLE_DEVICE=simulator`.

Demo logins:
- Admin: `admin@acelounge.com` / `Admin@123`
- Staff 1-4: `staff1@acelounge.com` through `staff4@acelounge.com` / `Staff@123`; credit password `Credit@123`
- Kitchen: `kitchen@acelounge.com` / `Staff@123`
- Customer: `alice@example.com`, `bob@example.com`, `charlie@example.com`, `diana@example.com`, `evan@example.com`, or `george@example.com` / `Customer@123`

These are demo-only seeded credentials.

## 3. ARCHITECTURE

Folder map:
- `app/` — Next.js pages and API route handlers.
- `app/admin/` — super-admin dashboard and management pages.
- `app/reception/` — staff table, session, customer, booking, stock and attendance views.
- `app/kitchen/` — kitchen live orders and KOT print view.
- `app/portal/` and `app/portal/book/` — customer portal and booking.
- `app/display/[tableId]/` — public table display.
- `app/t/[token]/` — signed public table QR page.
- `app/api/` — server routes for auth, sessions, billing, QR, food, stock, reports, staff and live events.
- `components/` — route-specific and shared React UI.
- `components/ui/` — shared visual primitives.
- `lib/` — auth, billing, credit, branches, timers, SSE, QR, offers, stock, food, reports, salary, stamps and integrations.
- `lib/payment/` — provider interface and mock implementation.
- `lib/device/` — table-device interface and simulator.
- `prisma/schema.prisma` — source of truth for models.
- `prisma/migrations/` — SQLite migrations.
- `prisma/seed.ts` — idempotent demo seed.
- `tests/unit/` — Vitest business-rule tests.
- `tests/e2e/` — Playwright acceptance, QR, kitchen and visual tests.
- `docs/specs/` — portable requirements, design, tasks and steering.
- `docs/screenshots/` — responsive visual evidence.

Data model highlights:
- `User` contains role, branch, auth hashes, customer tags/spend/discount state and staff credit lock state.
- `Branch`/`ClubProfile`, `Table` and `TableQrToken`; tables are branch-scoped, Standard/VIP and optionally maintained.
- `TableSession`, `SessionPlayer`, `SessionSplit`, `SessionExtension`, `RateConfig` and `RateSnapshot` implement sessions/pricing.
- `Bill`, `BillLineItem`, `BillSplit`, `Payment`, `BillNumberSequence` and `BillCorrection` implement immutable billing.
- `CreditEntry`, `Membership`, `MembershipConfig`, `Booking` implement credit/memberships/reservations.
- `AuditLog` and `Alert` provide append-only actions and operational alerts.
- `MenuCategory`, `MenuItem`, `StockItem`, `StockMovement`, `Supplier`, `MenuItemStockRecipe`, `FoodOrder`, `FoodOrderLine` and `Kot` implement food/inventory.
- `Offer`, `OfferUsage`, `CustomerStampCard`, `StampEvent`, `StampCardConfig` implement offers/rewards.
- `StaffProfile`, `AttendanceEntry`, `LeaveEntry`, `SalaryRun`, `SalarySlip` implement payroll.
- `DayClose`/`DayCloseReopen` implement closing/reopening.

Relations and branch scope are defined in `prisma/schema.prisma`.

API route families:
- Auth: `app/api/auth/{login,logout,switch-staff}/route.ts`
- Tables: `app/api/tables/route.ts`, status and QR rotation.
- Sessions: `app/api/sessions/route.ts` plus pause/resume/end/extend/players/void.
- Billing: preview/pay/split/correction.
- Credit: issue/repay/customer balances.
- Booking: create/list/cancel/run.
- QR: public QR read/start/food/payment and staff approve/reject.
- SSE: `app/api/events/route.ts`, display-specific stream and public QR stream.
- Food/menu/orders/KOT state; stock/suppliers/movement.
- Customers/memberships/offers/stamps.
- Staff/attendance/salary.
- Admin rates, club, reports, day close, exports, alerts and revenue.

Live updates use SSE in `lib/sse.ts`. `lib/timer-job.ts` starts a server-owned timer loop on first request, updates server timestamps and broadcasts table/timer status. Public streams use narrowed table/token payloads.

Key business rules:
- Money: integer paise and exact paise allocation; `lib/billing.ts`, `lib/billing/number.ts`.
- Happy-hour, membership, offer best-of and VIP minimum-bill resolution: `lib/billing.ts`, `lib/offers.ts`.
- Credit limit and staff credit password: `lib/credit.ts`, `app/api/credit/route.ts`.
- Append-only audit: `lib/audit.ts`.
- Server timers and warning/time-over: `lib/timer.ts`, `lib/timer-job.ts`.
- QR signing/token revocation and public scope: `lib/qr.ts`, `lib/public-qr.ts`.
- Stock deduction once on PREPARING and attributable cancellation restore: `lib/stock.ts`, `lib/food.ts`.
- Branch authorization and role isolation: `lib/auth.ts`, `lib/branches.ts`.
- Salary/attendance and report calculations: `lib/staff-salary.ts`, `lib/reports.ts`.

## 4. STATUS: DONE

- [x] Auth, server sessions, role and branch guards, staff switch — verify login/403 flows and `app/api/auth/`.
- [x] Table grid, statuses, server timers, display and SSE — verify reception/display at 1440 and 390, unit timer tests.
- [x] Billing modes, happy-hour boundaries, GST, exact splits, credit/payments and immutable bill numbers — `npm run test:unit`; inspect billing/credit/branch tests.
- [x] Signed QR start/payment/food with staff approval and public stream — Playwright `qr.spec.ts`; unit `qr.test.ts`.
- [x] Food, menu, KOT, kitchen role, stock recipes and atomic movements — `kitchen.spec.ts`, `food.test.ts`, `stock.test.ts`.
- [x] Customer profiles, CSV, offers, stamps/rewards — unit `phase5.test.ts`.
- [x] Inventory, suppliers, reorder and movement history — `stock.test.ts`.
- [x] Staff, attendance, salary, printable slips and mark-paid — `phase7.test.ts`.
- [x] Reports, GST, day close, reopen and Insights — `phase8.test.ts`.
- [x] Subscription demo, i18n foundation, responsive pages and visual theming — `phase9.test.ts`, readability and visual Playwright tests.
- [x] Seed data and idempotency — `npm run seed` completed successfully: 40 customers, 7 Bhayandar/4 Mira Road tables, 292 historical sessions.
- [x] 103 unit tests passed at 2026-12-14.
- [x] 5 Playwright E2E tests passed at 2026-12-14.
- [x] Production build passed at 2026-12-14.
- [x] Added `vercel.json` with the Next.js framework preset and explicit install/build commands to prevent Vercel from expecting a static `dist` output directory.
- [x] Reconciled stale `.kiro/specs/ace-lounge/tasks.md` Phase 20 checklist against the real implementation. Verified evidence in `PoolBackground.tsx`, `PageContainer.tsx`, `CircularProgress.tsx`, `ActivityLogView.tsx`, `CreditLedgerView.tsx`, `SettingsView.tsx`, `AdminShell.tsx`, `ReceptionGrid.tsx`, `prisma/seed.ts`, responsive Playwright tests and unit tests; then ticked Phase 20 task records in the source and portable spec copies.

## 5. STATUS: IN PROGRESS

- No active code task remains in the reconciled in-progress item. The stale `.kiro/specs/ace-lounge/tasks.md` Phase 20 items were verified and ticked in both the source and `docs/specs/tasks.md`.
- Current verification: 78 ESLint warnings, 0 errors. Main areas are unused imports/variables, hook dependencies, `window.location.href` navigation and one `<img>` warning.
- Unit tests: 103 passed. Production build passed. The five Playwright tests were separately passed in the previous verification run.
- Next concrete step: begin the highest-priority remaining item in section 6, real Razorpay gateway integration. This is not started and is client-facing; its exact merchant credentials and callback policy require decision, but do not alter payment behavior until a decision is supplied.

## 6. STATUS: NOT STARTED

No clearly incomplete core Operations Suite task remains in `operations-suite/tasks.md`; all listed phases 0-9 are checked.
- Real Razorpay gateway integration — **medium/large**, explicitly optional future demo boundary.
- Real IoT/table relay — **large**, explicitly optional future demo boundary.
- Real SMS delivery — **medium**, not shown by real code/spec as a required completed demo integration.
- Real thermal/printer networking or PDF service — **medium**; current browser print/HTML adapter is implemented.
- PostgreSQL production migration and production secret/hosting setup — **large**, explicitly a future target.
- Native mobile apps — **large**, out of original demo scope.
- GST filing/CA workflow — **large**, reporting only is implemented; filing is out of scope.
- Verify and close stale `.kiro` Phase 20 unchecked items — **medium**; code appears implemented, but acceptance evidence should be reconciled per phase.

## 7. KNOWN BUGS AND RISKS

- Lint reports 78 warnings. It passes exit 0, but cleanup would reduce code risk.
- An initial parallel build/E2E run failed because Playwright saw a build manifest while build wrote `.next`; rerun sequentially passed.
- Mock payment provider always verifies success; real payment/UPI settlement is not possible.
- QR UPI uses `UPI_VPA` default; verify real VPA and gateway before production.
- Staff idle timeout, 8-hour absolute session and cookie semantics may differ from spec; inspect `lib/auth.ts`.
- Public route throttling implementation and restart persistence should be load-tested.
- In-memory login/rate-limit maps do not persist across restarts or server instances.
- SQLite is demo-grade for this scope; production concurrency/locking and backup need a decision.
- Production TLS/CSRF/Origin defense needs deployment review.
- Secret configuration uses placeholders. Confirm `.env.local` is excluded from git.
- Old `.kiro` task text and README/task summaries can disagree; do not treat unchecked text as automatically incomplete.

## 8. DECISIONS AND ASSUMPTIONS

- Demo roles: Super Admin, Staff, Kitchen and Customer; Staff is branch-bound.
- INR and integer paise; Asia/Kolkata happy-hour calculation.
- All implemented discounts use a best-of rule instead of stacking.
- Credit limit is ₹2,000 per customer in seed/config; scope beyond this needs client confirmation.
- Mock payments, browser printer and WhatsApp share are accepted demo boundaries.
- Default GST is 18% table and 5% food, configurable in club profile.
- Seed credentials are demo-only and not production credentials.
- Unknown decisions: real GST filing, tax policy, Razorpay merchant details, real printer hardware, QR auto-start policy, SMS provider, PostgreSQL hosting and backup.

## 9. CONVENTIONS

- Next.js/App Router route handlers validate Zod input, call auth/role guards and delegate to `lib/`.
- Use existing `components/ui/` patterns and route components. Do not inline business calculations in handlers or UI.
- React: PascalCase `.tsx`; source: kebab-case `.ts`; database: Prisma PascalCase.
- Environment names are SCREAMING_SNAKE_CASE.
- Audit and credit records are append-only; corrections are reversing rows.
- Preserve role/branch isolation. Staff see own activity/attendance unless explicitly authorized.
- UI: pool-felt dark theme, accessible contrast, tabular numerals, labels >=14px, body >=16px.
- Testing: Vitest for billing/timer/credit/food/stock/branch logic; Playwright for acceptance/visual flows.
- No secrets, plaintext password fields, raw tokens or personal data in logs/docs.

## 10. NEXT STEPS CHECKLIST

1. Read `HANDOFF.md`, `AGENTS.md`, `README.md`, and `docs/specs/`.
2. Run `git status --short` and review only changes you intend to make.
3. Run `npm install` if dependencies are missing.
4. Run `npm run db:setup` and `npm run seed`.
5. Start `npm run dev` and log in with the demo admin.
6. Run `npm run test:unit` as the baseline.
7. Run `npm run lint` and triage the 78 warnings.
8. Reconcile stale `.kiro/specs/ace-lounge/tasks.md` Phase 20 against real code.
9. Fix only a confirmed gap; add a focused Vitest or Playwright test for behavior changes.
10. Run `npm run build` and `npm run test:e2e` sequentially, update docs and commit.

## 11. PROMPT FOR THE NEXT AI TOOL

Read `HANDOFF.md`, `AGENTS.md`, `README.md`, and every file in `docs/specs/` before changing code. Continue from HANDOFF section 5; do not rebuild or redesign the Next.js app. Verify every claim against current code, tests and git state. Preserve integer-paise money, role/branch isolation, append-only audit/credit records, server timers, mock payment/device boundaries and the snooker-felt UI. The stale `.kiro` Phase 20 checklist may be already implemented. First run `git status --short`, identify a concrete confirmed gap or warning, and add a focused test. Run `npm run test:unit`, `npm run lint`, `npm run build`, and `npm run test:e2e` sequentially. Record pass/fail changes in `HANDOFF.md` and `docs/CHANGELOG.md`. Do not add real credentials or personal data.

## Exact Git Commit Commands

Run from `E:\Snooker Lounge\ace-lounge`:

```powershell
cd "E:\Snooker Lounge\ace-lounge"
git add --all
git diff --cached --stat
git commit -m "docs: add project handoff and portable specs" -m "Co-authored-by: Copilot <223556219+Copilot@users.noreply.github.com>"
git status --short
```
