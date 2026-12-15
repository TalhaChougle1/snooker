# The Ace Lounge — Implementation Tasks

**Version:** 1.0  
**Date:** 2026-12-11  
**Depends on:** design.md v1.0

---

## Rules for every task

1. The app must start (`npm run dev`) without errors after every task is marked complete.
2. Business logic lives in `src/lib/`; route handlers only call lib functions.
3. Every new API route must be wrapped with `withAuth()` and enforce the documented roles.
4. All money is integer paise; all timestamps are UTC in the database.
5. No secrets, no plaintext passwords, no console-logged tokens — ever.
6. Commit message prefix convention: `feat:`, `fix:`, `chore:`, `test:`.

---

## Phase 1 — Project Scaffold, Schema, Auth

### Task 1.1 — Project scaffold
- [x] Initialise a Next.js 14+ project with the App Router, TypeScript strict mode, and Tailwind CSS in the workspace root (`e:\Snooker Lounge`).
- [x] Install all approved dependencies from the tech-stack steering file: `prisma`, `@prisma/client`, `zod`, `argon2`, `date-fns`, `date-fns-tz`, `next-pwa` (or `@ducanh2912/next-pwa`).
- [x] Install dev dependencies: `vitest`, `@vitejs/plugin-react`, `playwright`, `@playwright/test`.
- [x] Create `.env.example` with all variables from design section 11. Create `.env.local` (gitignored) with working local values.
- [x] Add a `.gitignore` that covers `.env.local`, `*.db`, `node_modules`, `.next`.
- [x] Configure `tailwind.config.ts` with the dark lounge theme: background `#0d1117`, accent green `#1a4a2e`, felt green `#2d6a4f`. Add custom font size for display screens.
- [x] Configure `vitest.config.ts` targeting `tests/unit/**`.
- [x] Configure `playwright.config.ts` targeting `tests/e2e/**`, base URL `http://localhost:3000`.
- [x] Add `npm run` scripts: `dev`, `build`, `db:migrate`, `db:seed`, `db:setup` (migrate + seed), `test:unit`, `test:e2e`.

**Verification:** `npm run dev` starts with no errors; Tailwind classes render correctly on a placeholder page.

---

### Task 1.2 — Prisma schema
- [x] Create `prisma/schema.prisma` with the complete schema from design section 2: all 16 models, all enums, all relations and indexes exactly as specified.
- [x] Set `provider = "sqlite"` with `url = env("DATABASE_URL")`.
- [x] Add a comment `// switch provider to "postgresql" for production` above the datasource block.
- [x] Run `npx prisma migrate dev --name init` to create the initial migration.
- [x] Run `npx prisma generate` to generate the client.
- [x] Create `src/lib/db.ts` as a Prisma client singleton (guard against hot-reload creating multiple instances in development).

**Verification:** `npx prisma studio` opens and shows all tables. `src/lib/db.ts` exports a single `prisma` instance.

---

### Task 1.3 — Seed script
- [x] Create `prisma/seed.ts` using the seed data table from design section 10.
- [x] Seed in this order: RateConfig (1 active), MembershipConfig (all 4 tiers), Users (1 admin, 4 staff, 8 customers), Tables (4), Memberships (for the 6 non-free-tier customers), Bookings (5), TableSessions (5 completed with Bills), CreditEntries (4), AuditLogs (sample events).
- [x] Hash all passwords with argon2 before inserting. Staff credit password hash stored separately.
- [x] Log each seeded entity count on completion (e.g. `Seeded 4 tables`). No passwords in logs.
- [x] Wire `prisma/seed.ts` to `package.json` `prisma.seed` field so `npx prisma db seed` runs it.
- [x] `db:setup` script runs `prisma migrate deploy` then `prisma db seed`.

**Verification:** `npm run db:setup` completes without errors. `npx prisma studio` shows all seeded records. Admin login credentials from README work.

---

### Task 1.4 — Auth middleware and session management
- [x] Create `src/lib/auth.ts` with:
  - `createSession(userId, ipAddress, userAgent)` → creates `AppSession`, returns token
  - `getSession(request)` → reads cookie, validates token, checks expiry, updates `lastActiveAt`, returns `{ user, session }` or `null`
  - `invalidateSession(token)` → deletes the `AppSession` row
  - `withAuth(handler, roles[])` → higher-order function wrapping Route Handlers; calls `getSession`, checks role, returns 401/403 as appropriate; attaches `ctx.user` and `ctx.session` to the request context
  - Idle timeout: if `now() - lastActiveAt > SESSION_IDLE_MINUTES_STAFF * 60s` for staff/admin, invalidate and return 401
- [x] Store session token in an HttpOnly, Secure, SameSite=Strict cookie named `ace_session`.
- [x] Create `src/types/auth.ts` with `AuthContext`, `SessionUser` types.

**Verification:** A test route wrapped with `withAuth` returns 401 without a cookie and 403 for a wrong role.

---

### Task 1.5 — Login, logout, and audit logging
- [x] Create `POST /api/auth/login` route handler:
  - Zod schema: `{ email: string, password: string }`
  - Fetch user by email; run `argon2.verify`
  - On fail: write `AuditLog { action: 'LOGIN_FAILED' }`, return 401 with generic message
  - On pass: create session, write `AuditLog { action: 'LOGIN' }`, set cookie, return `{ role, name }`
  - Rate limit: 5 attempts per IP per 15 minutes (in-memory sliding window); return 429 on breach
- [x] Create `POST /api/auth/logout` route handler: invalidate session, clear cookie, write `AuditLog { action: 'LOGOUT' }`.
- [x] Create `src/lib/audit.ts` with `writeAuditLog()` as specified in design section 3.5. Never include password-related fields in `before`/`after`.
- [x] Login page at `/login`: email + password form, error message display, redirect to `/reception` (staff) or `/admin` (admin) or `/portal` (customer) based on role.

**Verification:** Logging in with seeded credentials redirects correctly. Wrong password returns a generic error. After 5 wrong attempts, further attempts return 429.

---

### Task 1.6 — Fast staff switch
- [x] Create `POST /api/auth/switch-staff` route handler: requires active staff session; accepts `{ email, password }`; verifies credentials; invalidates old session; creates new session for the new staff user; writes logout/login audit events.
- [x] Create the `/reception/switch` screen: a simple form showing "Switch Staff" with email and password fields. On success, redirect to `/reception`.

**Verification:** Switching staff logs the previous session out and attributes subsequent actions to the new staff member.

---

## Phase 2 — Tables, Timer, SSE

### Task 2.1 — Table API and status transitions
- [x] Create `GET /api/tables`: returns all tables with current status, activeSessionId, and timer state (computed from stored timestamps via `computeTimerState()`).
- [x] Create `PATCH /api/tables/[id]/status`: ADMIN only; validates transition (only `MAINTENANCE` toggle allowed here); writes audit log.
- [x] Create `src/lib/timer.ts` with `computeTimerState(session, now)` as specified in design section 3.2. Pure function, no DB calls.
- [x] Add Zod schemas for all table-related request/response types in `src/types/tables.ts`.

**Verification:** `GET /api/tables` returns 4 tables with correct computed timer states matching the seed data.

---

### Task 2.2 — SSE event stream
- [x] Create `src/lib/sse.ts`: singleton `EventEmitter` with `subscribe(clientId, roles, tableId?)` and `broadcast(event, roles)`.
- [x] Create `GET /api/events`: authenticated SSE stream; role-filtered using the event type table from design section 5; sets `Content-Type: text/event-stream`, `Cache-Control: no-cache`, `Connection: keep-alive`; cleans up on client disconnect.
- [x] Create `GET /api/events/display/[tableId]`: unauthenticated; sends only `TABLE_UPDATE`, `TIMER_TICK`, `TIME_OVER`, `WARNING`, `DEVICE_STATE` for the specific table.
- [x] Create a timer background job (`src/lib/timer-job.ts`): runs every second; for each `RUNNING` or `WARNING` session, computes timer state and broadcasts `TIMER_TICK`; triggers `WARNING` event when `remainingMs` crosses the 5-minute threshold; triggers `TIME_OVER` when `remainingMs <= 0` and updates the session's `timeOverAt` and table status in the DB.
- [x] Start the timer job on first request using Next.js `globalThis` guard to prevent multiple instances.

**Verification:** Opening two browser tabs — one at `/reception` and one at `/display/[tableId]` — both update in real time when a session's time changes without page refresh.

---

### Task 2.3 — Session start, pause, resume, end
- [x] Create `POST /api/sessions`: STAFF; Zod schema `{ tableId, billingMode, gameType, customerId?, bookedMinutes?, frameCount?, bookingId? }`; snapshots current active `RateConfig` into a `RateSnapshot`; creates `TableSession`; updates table status to `RUNNING`; broadcasts `TABLE_UPDATE`; writes audit log.
- [x] Create `PATCH /api/sessions/[id]/pause`: STAFF; sets `pausedAt`, updates status to `PAUSED`; broadcasts; audit log.
- [x] Create `PATCH /api/sessions/[id]/resume`: STAFF; accumulates `totalPausedMs += (now - pausedAt)`; clears `pausedAt`; sets status to `RUNNING`; broadcasts; audit log.
- [x] Create `PATCH /api/sessions/[id]/end`: STAFF; sets `endedAt`; computes final bill via `calculateBill()`; sets table status to `FREE`; broadcasts; audit log. Does not collect payment — that is a separate step.
- [x] Create `src/lib/billing.ts` stub: `calculateBill(session)` returns a `BillResult` with an empty line items array for now (full implementation in Phase 3).

**Verification:** Starting a session on Table 1 changes its status to Running on the grid in real time. Pausing and resuming updates status accordingly. Ending returns the table to Free.

---

### Task 2.4 — Table display screen
- [x] Create the `/display/[tableId]` page as a Client Component:
  - Subscribes to `/api/events/display/[tableId]` SSE stream
  - Shows: table number, status badge, elapsed time (counting up), remaining time (counting down), billing rate
  - On `TIME_OVER` event: shows full-screen overlay "Your turn is over. Please pay or inform the reception to continue." in large text; plays `/public/sounds/time-over.mp3`
  - On page load/refresh: fetches current session state from the server; resumes display from stored timestamps — no reset
- [x] Add a sound file placeholder at `public/sounds/time-over.mp3` (use a short beep; note in README to replace for production).
- [x] Style for readability at a distance: minimum 48px font for time values, high contrast on dark background.

**Verification:** Refreshing the display page does not reset the timer. `TIME_OVER` overlay and sound play when the timer expires.

---

### Task 2.5 — TableDevice simulator
- [x] Create `src/lib/device/interface.ts` with the `TableDevice` interface from design section 4.2.
- [x] Create `src/lib/device/simulator.ts`: stores light state in `globalThis` Map; `setLight()` updates state and broadcasts a `DEVICE_STATE` SSE event.
- [x] Create `src/lib/providers.ts`: reads `TABLE_DEVICE` env var and exports a singleton `tableDevice` instance.
- [x] On `TIME_OVER`: call `tableDevice.setLight(tableId, 'BLINK')`.
- [x] After grace period (from `RateConfig.gracePeriodMinutes`): call `tableDevice.setLight(tableId, 'OFF')`.
- [x] On `TableCard` component: show a light icon (🟢/🟡/⚫) reflecting the simulator state via SSE.

**Verification:** When a session expires, the table card light icon blinks, then goes off after the grace period.

---

## Phase 3 — Billing Engine

### Task 3.1 — Core billing calculation
- [x] Implement the full `calculateBill(session: TableSession & { rateSnapshot, extensions, customer? })` function in `src/lib/billing.ts`:
  - Build a list of active play intervals (start → end, excluding pauses, adding extensions)
  - For PER_MINUTE and PER_HOUR: split each interval at happy-hour boundaries (10:00 and 16:00 IST); price each sub-interval at its rate; produce one `BillLineItem` per sub-interval
  - For PER_FRAME: apply the rate active at frame start time; produce one `BillLineItem` per frame
  - Apply discount: `max(happyHourSavingPct, memberDiscountPct)` unless `noDiscount` is true
  - Deduct free play minutes (if applicable) as a negative line item
  - Return `BillResult { lineItems, subtotalPaise, discountPaise, totalPaise }`
- [x] All intermediate calculations in integer paise. No floating-point math in monetary paths.
- [x] Write Vitest unit tests in `tests/unit/billing.test.ts` covering:
  - Standard per-frame, per-minute, per-hour billing
  - Session that starts before happy hours (standard rate only)
  - Session entirely within happy hours (happy rate only)
  - Session crossing the 10:00 happy-hour start boundary
  - Session crossing the 16:00 happy-hour end boundary
  - Session crossing both boundaries
  - Member discount applied when it beats happy-hour saving
  - Happy-hour rate applied when it beats member discount
  - `noDiscount` flag suppresses all discounts
  - Free play deduction capped at remaining balance

**Verification:** All billing unit tests pass. `npm run test:unit` exits 0.

---

### Task 3.2 — Bill split
- [x] Implement `validateAndSaveSplit(billId, splits: { playerLabel, ratioPct, amountPaise }[])` in `src/lib/billing.ts`:
  - Validate `sum(ratioPct) === 100`
  - Validate `sum(amountPaise) === bill.totalPaise` (exact integer comparison)
  - If either check fails, throw a validation error (do not persist)
  - Write `BillSplit` rows in a transaction
- [x] Create `POST /api/billing/[sessionId]/split`: STAFF; Zod schema; calls `validateAndSaveSplit`.
- [x] `BillSplitEditor` component: two ratio inputs (default 50/50); live preview of each player's share in INR; shows validation error if shares don't sum to total.
- [x] Vitest test in `tests/unit/billing.test.ts`: split 50:50, 70:30, 100:0 all validate correctly; a split summing to totalPaise ± 1 fails.

**Verification:** Saving a bill split with shares that do not sum to the total returns a validation error. Valid splits persist.

---

### Task 3.3 — Bill preview and payment
- [x] Create `GET /api/billing/[sessionId]/preview`: STAFF; calls `calculateBill` with current timestamps (session not yet ended); returns `BillResult` as JSON.
- [x] Create `POST /api/billing/[sessionId]/pay`: STAFF; Zod schema `{ method: PaymentMethod, amountPaise: number, providerRef?: string }`:
  - Re-calculate the bill server-side from stored session data; ignore client's `amountPaise`
  - Call `paymentProvider.verifyPayment()` for non-cash methods; reject if `verified === false`
  - Create `Payment` record with the server-verified amount
  - If full amount paid: set `bill.finalizedAt`, update session/table status appropriately, broadcast `TABLE_UPDATE`
  - Write audit log
- [x] Create `src/lib/payment/interface.ts` and `src/lib/payment/mock.ts` as specified in design section 4.1.
- [x] `BillingPage` screen: shows `BillPreview` component with live line items; `PaymentModal` for method selection and confirmation.
- [x] `BillPreview` component: renders each `BillLineItem` with description and amount; shows subtotal, discount, and total.

**Verification:** Paying for a session finalises the bill, updates the table to Free, and shows the correct itemised breakdown. The client-submitted amount is never used directly.

---

### Task 3.4 — Session extend
- [x] Create `PATCH /api/sessions/[id]/extend`: STAFF; Zod schema `{ addedMinutes: number, paymentMethod: PaymentMethod, creditPassword?: string }`:
  - If `paymentMethod === 'CREDIT'`: call credit issuance flow (Phase 4) — requires `creditPassword`
  - Otherwise: verify payment with provider
  - On success: create `SessionExtension` row; add `addedMinutes` to `bookedMinutes`; re-broadcast timer state
  - Write audit log with before/after `bookedMinutes`
- [x] On the `SessionDetail` screen: add an "Extend" button that opens a modal for entering additional minutes and payment method.

**Verification:** Extending a session by 15 minutes updates the timer and prevents expiry until the new total is reached.

---

## Phase 4 — Credit System and Audit

### Task 4.1 — Credit issuance
- [x] Implement `issueCredit(params)` in `src/lib/credit.ts` as specified in design section 3.3:
  - Open a Prisma serialised transaction (`prisma.$transaction` with `BEGIN EXCLUSIVE` on SQLite)
  - Sum all `CreditEntry.amountPaise` for the customer where `amountPaise > 0` minus repayments
  - Check `currentBalance + params.amountPaise <= creditLimitPaise` from active `RateConfig`
  - If over limit: throw `CreditLimitExceededError`
  - Insert `CreditEntry` with `runningBalancePaise` calculated
  - Write audit log within the same transaction
  - Commit
- [x] Create `POST /api/credit`: STAFF; Zod schema `{ customerId, amountPaise, reason, sessionId?, creditPassword }`:
  - Verify `creditPassword` against `session.user.creditPasswordHash` using `argon2.verify`
  - On mismatch: increment `wrongCreditAttempts` atomically; if count reaches 3, set `creditLockedUntil`, create `Alert { type: WRONG_CREDIT_PASSWORD }`, broadcast alert via SSE to ADMIN clients; return 403
  - If `creditLockedUntil > now()`: return 423 Locked
  - On match: reset `wrongCreditAttempts` to 0; call `issueCredit()`
- [x] Vitest tests in `tests/unit/credit.test.ts`:
  - Customer with ₹1,800 balance: ₹300 request blocked, ₹200 request accepted
  - Concurrent issuance simulation: two calls for ₹150 each with balance ₹1,900 — only one succeeds

**Verification:** Credit limit is enforced. Wrong password increments the counter. Third wrong attempt locks and creates an alert.

---

### Task 4.2 — Credit repayment
- [x] Create `POST /api/credit/repay`: STAFF; Zod schema `{ customerId, amountPaise, reason, sessionId? }`:
  - Insert a `CreditEntry` with negative `amountPaise` (repayment)
  - `runningBalancePaise` decremented accordingly
  - Write audit log
  - Return updated outstanding balance

**Verification:** Recording a full repayment brings the customer balance to zero. Partial repayment reduces it proportionally.

---

### Task 4.3 — Credit balance API
- [x] Create `GET /api/credit/customer/[id]`: STAFF and ADMIN; returns `{ outstandingPaise, limitPaise, remainingPaise, entries[] }`. For STAFF: `entries` omits the `staffId` field. For ADMIN: `entries` includes `staffId` and staff name.
- [x] `CustomerDetail` page: shows `CreditBadge` (outstanding amount in red) and remaining limit. Staff see aggregate only. No other staff names.

**Verification:** Staff endpoint returns entries without staff names. Admin endpoint includes them.

---

### Task 4.4 — Audit log completeness
- [x] Audit all existing route handlers (login, logout, session start/pause/resume/end, payment, credit, extend) and confirm every action writes an `AuditLog` entry.
- [x] Add any missing `writeAuditLog()` calls.
- [x] Confirm no `before`/`after` JSON includes `passwordHash`, `creditPasswordHash`, or any secret field.

**Verification:** After running through the main flows, the audit log table contains entries for every action type listed in REQ-8.4.

---

### Task 4.5 — Alerts
- [x] Create `src/lib/alerts.ts` with `createAlert(type, message, relatedId?)` — inserts an `Alert` row and broadcasts an `ALERT` SSE event to ADMIN clients.
- [x] Wire up all alert triggers:
  - `TIME_OVER_UNPAID`: timer job checks every minute for sessions in `TIME_OVER` status where no payment exists and `timeOverAt < now - 10 min`; creates alert if not already alerted.
  - `WRONG_CREDIT_PASSWORD`: already wired in Task 4.1.
  - `CREDIT_NEAR_LIMIT`: after each `issueCredit()`, if `newBalance >= 0.9 × creditLimitPaise`, create alert.
  - `MANUAL_BILL_EDIT`: create alert whenever a bill line item is manually modified (admin action).
  - `VOIDED_SESSION`: create alert on `PATCH /api/sessions/[id]/void`.
- [x] `PATCH /api/sessions/[id]/void`: ADMIN only; sets `isVoided`, adds void audit log, creates `VOIDED_SESSION` alert.

**Verification:** Letting a session expire without payment for 10 minutes generates a `TIME_OVER_UNPAID` alert visible on the admin dashboard.

---

## Phase 5 — Admin Dashboard

### Task 5.1 — Admin layout and live table overview
- [x] Create the `(admin)` route group layout: wraps all `/admin/**` pages with ADMIN role guard; shows nav with links to Dashboard, Activity, Credit Ledger, Settings.
- [x] `AdminDashboard` page (`/admin`):
  - Live table grid (same SSE-driven `TableGrid` component, but all tables visible)
  - Highlights `WARNING` and `TIME_OVER` tables with coloured borders
  - `AlertBanner` component at the top: lists unacknowledged alerts with acknowledge button
- [x] `PATCH /api/admin/alerts/[id]/ack`: ADMIN; sets `acknowledgedBy`, `acknowledgedAt`; writes audit log.

**Verification:** Admin dashboard shows all 4 tables live. Acknowledging an alert removes it from the banner and records the action.

---

### Task 5.2 — Revenue reports
- [x] Create `GET /api/admin/revenue`: ADMIN; query params `{ from, to, tableId?, billingMode?, paymentMethod? }`; returns aggregated revenue by day, table, billing mode, and payment method.
- [x] Create `GET /api/admin/revenue/export`: ADMIN; same filters; streams a CSV response.
- [x] `RevenueChart` component: bar chart (use a lightweight SVG implementation or recharts); toggles between day/table/mode views.
- [x] Admin Revenue page at `/admin/settings` area or dedicated `/admin/revenue`.

**Verification:** Revenue totals match the sum of `Payment.amountPaise` for the filtered period.

---

### Task 5.3 — Staff activity log
- [x] Create `GET /api/admin/activity`: ADMIN; query params `{ staffId?, action?, from?, to?, page, pageSize }`; returns paginated `AuditLog` entries with actor name and all fields.
- [x] Create `GET /api/admin/activity/export`: ADMIN; same filters; streams CSV.
- [x] `ActivityLog` page at `/admin/activity`: `ActivityTable` component with filter sidebar (staff picker, action type multi-select, date range); pagination; export button.
- [x] Staff self-view: `GET /api/activity/me` — STAFF only; returns only the authenticated staff member's own logs. Any attempt to pass a different `staffId` returns 403.

**Verification:** Admin sees all staff activity. A staff member's own activity endpoint returns only their entries. Sending another staff ID returns 403.

---

### Task 5.4 — Credit ledger view
- [x] Create `GET /api/admin/credit-ledger`: ADMIN; returns all `CreditEntry` rows with customer name, phone, issuing staff name, amount, reason, and running balance.
- [x] Create `GET /api/admin/credit-ledger/export`: ADMIN; CSV export.
- [x] `CreditLedger` page at `/admin/credit-ledger`: table with customer grouping; shows outstanding totals per customer; export button.

**Verification:** Ledger shows all 4 seeded credit entries. Exporting produces a valid CSV.

---

### Task 5.5 — Settings: rates and staff management
- [x] `Settings` page at `/admin/settings` with tabs: Rates, Membership Tiers, Staff, Credit Limit.
- [x] **Rates tab**: form pre-filled from active `RateConfig`; on submit calls `PUT /api/admin/rates`; creates a new `RateConfig` row and sets it active; deactivates previous; writes audit log with before/after values.
- [x] `PUT /api/admin/rates`: ADMIN; Zod schema for all rate fields; validates positive integers.
- [x] **Staff tab**: lists staff accounts; "Add Staff" form; password reset button.
- [x] `POST /api/admin/staff`: ADMIN; creates user with `role: STAFF`; hashes password.
- [x] `PATCH /api/admin/staff/[id]/reset-password`: ADMIN; re-hashes new password; writes audit log.

**Verification:** Changing a rate creates a new `RateConfig` row. The old row is not modified. New sessions use the new rate.

---

## Phase 6 — Memberships

### Task 6.1 — Membership config management
- [x] Seed `MembershipConfig` for all 4 tiers with sample defaults from requirements section REQ-7.1.
- [x] `GET /api/memberships/config`: returns all 4 tier configs. Accessible to STAFF (read) and ADMIN (read/write).
- [x] `PUT /api/memberships/config`: ADMIN only; updates `MembershipConfig` for one or all tiers; writes audit log.
- [x] Membership Tiers tab in Settings: editable table of all tier values.

**Verification:** Updating a tier's discount percentage persists and is reflected in billing for new sessions.

---

### Task 6.2 — Membership assignment and expiry
- [x] `POST /api/memberships/[customerId]`: STAFF or ADMIN; assigns or renews a tier; sets `startDate = today`, `endDate = startDate + 30 days`; resets monthly counters (`freePlayUsedMins`, `guestPassesUsed`, `lateCancellations`).
- [x] Monthly reset job: on the first request of each day, check for expired memberships (`endDate < today`) and set `Membership.tier = NONE` (or create a new NONE membership record). Log the change.
- [x] `CustomerDetail` page: shows tier badge, expiry date, remaining free play, remaining guest passes, loyalty points.

**Verification:** A Premium membership that expired yesterday shows as Non-member. Free play and pass counts display correctly.

---

### Task 6.3 — Apply membership benefits in billing
- [x] In `calculateBill()`: fetch the customer's active membership tier and config.
- [x] Apply tier discount (`tableDiscountPct`) vs happy-hour saving — take the larger discount.
- [x] Deduct free play minutes (up to `freePlayRemainingMins`) as a line item.
- [x] After bill finalisation, decrement `Membership.freePlayUsedMins` by the minutes deducted.
- [x] Add loyalty points: `Math.floor(totalPaise / 100) × (loyaltyMultiplierX10 / 10)` — round down; update `Membership.loyaltyPoints`.
- [x] Vitest tests for discount precedence (member beats happy, happy beats member, noDiscount flag).

**Verification:** A Premium member's bill shows a 20% discount line item. Free play deduction appears as a separate line item.

---

## Phase 7 — Bookings

### Task 7.1 — Create booking
- [x] Create `POST /api/bookings`: STAFF or CUSTOMER; Zod schema `{ tableId, customerId, slotStart, slotEnd, billingMode, gameType }`:
  - Validate booking window based on membership tier
  - Calculate required advance: `advancePaise = totalEstimatedPaise × advancePct / 100`
  - Slot conflict check inside a transaction (SQL from design section 3.4)
  - Create `Booking { status: CONFIRMED }`
  - If advance > 0: create a pending `Payment` for the advance; call `paymentProvider.createOrder()`; return order ID for client to complete payment
  - Write audit log
- [x] `SlotPicker` component: calendar grid showing availability by table; greys out booked slots; enforces booking window for current user's tier.

**Verification:** Attempting to book an already-booked slot returns a conflict error. Two concurrent booking attempts for the same slot — only one succeeds.

---

### Task 7.2 — Cancellation and refund
- [x] Create `PATCH /api/bookings/[id]/cancel`: STAFF or owner CUSTOMER:
  - Compute `hoursUntilSlot = (slotStart - now) / 3_600_000`
  - If > 1 hour: `refundPaise = advancePaise`
  - If ≤ 1 hour: `refundPaise = Math.floor(advancePaise * 0.5)`
  - If the customer has a free late cancellation remaining (Basic/Premium), and this qualifies as a late cancellation: set `refundPaise = advancePaise` and decrement `Membership.lateCancellations`
  - Call `paymentProvider.refund()` for the refund amount
  - Set `Booking.status = CANCELLED`, record `cancelledAt`, `refundPaise`, `refundedAt`
  - Write audit log
- [x] Vitest test in `tests/unit/booking.test.ts`: cancel at exactly 61 min before → 100% refund; cancel at 60 min before → 50% refund; cancel at 30 min before → 50% refund.

**Verification:** Cancelling 30 minutes before a slot deducts 50% of the advance. Cancelling 2 hours before returns the full advance.

---

### Task 7.3 — No-show detection
- [x] In the timer background job: every minute, query for `CONFIRMED` bookings where `slotStart + 15 min < now`. For each: set `status = NO_SHOW`, write audit log, broadcast `TABLE_UPDATE` for the table (slot released).
- [x] `BookingList` page: shows today's bookings with status badges (Confirmed, Running, Completed, Cancelled, No Show). Staff can click a booking to run it (convert to session).

**Verification:** A booking whose slot start was 20 minutes ago and has not been started is marked No Show.

---

### Task 7.4 — Run booking as session
- [x] Create `POST /api/bookings/[id]/run`: STAFF; validates booking is `CONFIRMED` and slot time is within range; calls `POST /api/sessions` logic internally, linking `TableSession.bookingId`; sets `Booking.status = RUNNING`.

**Verification:** Starting a booked session correctly links the session to the booking and updates both statuses.

---

## Phase 8 — Customer Portal and Staff Privacy

### Task 8.1 — Customer portal
- [x] Create the `(customer)` route group layout: wraps `/portal/**` with CUSTOMER role guard.
- [x] `CustomerPortal` page (`/portal`): shows membership tier badge + expiry, outstanding balance (prominent if > 0), loyalty points, next booking.
- [x] `GET /api/customers/me/history`: CUSTOMER; returns own session history with finalised bills, session dates, and amounts.
- [x] `GET /api/bookings/me`: CUSTOMER; returns own bookings.
- [x] Customer booking flow at `/portal/book`: uses `SlotPicker`; enforces tier-based booking window; shows advance required; payment flow.

**Verification:** A customer account cannot access another customer's data. Booking window is enforced per tier.

---

### Task 8.2 — Staff privacy enforcement
- [x] Audit all STAFF-accessible endpoints and confirm:
  - `GET /api/admin/activity` is ADMIN only (not STAFF)
  - `GET /api/activity/me` filters by `actorId === session.user.id` server-side
  - `GET /api/credit/customer/[id]` omits `staffId` for STAFF role
  - No staff name appears in any STAFF-role response body
- [x] Write a Playwright test (`tests/e2e/staff-privacy.spec.ts`): log in as Staff A; attempt to fetch Staff B's activity via API; assert 403.

**Verification:** Staff privacy Playwright test passes.

---

## Phase 9 — PWA, Tests, Polish

### Task 9.1 — PWA setup
- [x] Create `public/manifest.json` with the content from design section 9.
- [x] Generate and add PWA icons at `public/icons/icon-192.png` and `public/icons/icon-512.png` (placeholder icons using the green felt theme for the demo).
- [x] Configure `next-pwa` (or `@ducanh2912/next-pwa`) in `next.config.ts`: register service worker; cache the app shell; exclude `/api/**` from cache.
- [x] Add `<link rel="manifest">` and theme-color meta tag to the root layout.
- [x] Test PWA install prompt appears in Chrome on Android (or Chrome DevTools device mode).

**Verification:** Chrome DevTools Application panel shows "Installable" for the PWA.

---

### Task 9.2 — Demo mode
- [x] In `src/lib/timer.ts`: if `process.env.DEMO_MODE === 'true'`, multiply elapsed milliseconds by 60 when computing timer state (1 real second = 1 simulated minute).
- [x] Show a yellow "DEMO MODE" banner in the root layout when `DEMO_MODE=true`.
- [x] `.env.local` ships with `DEMO_MODE=false`; `.env.example` documents the flag.

**Verification:** With `DEMO_MODE=true`, a 35-frame session expires in approximately 35 real seconds.

---

### Task 9.3 — Vitest unit tests
- [x] `tests/unit/billing.test.ts`: all 10 cases from Task 3.1 plus split validation from Task 3.2.
- [x] `tests/unit/credit.test.ts`: limit enforcement and concurrent request simulation from Task 4.1.
- [x] `tests/unit/booking.test.ts`: cancellation refund cases from Task 7.2.
- [x] All tests must pass with `npm run test:unit`.

**Verification:** `npm run test:unit` exits 0 with no skipped tests.

---

### Task 9.4 — Playwright acceptance tests
Write tests in `tests/e2e/` that run against the seeded local database. Each test maps to the acceptance criteria in requirements section Epic 13.

- [x] `at1-frame-expiry.spec.ts` (AT-1): Start a PER_FRAME session in DEMO_MODE; wait for expiry; assert display screen shows the Turn Over overlay; refresh the display page; assert overlay is still shown.
- [x] `at2-credit-limit.spec.ts` (AT-2): Log in as a customer with ₹1,800 balance; attempt ₹300 credit → assert blocked; attempt ₹200 credit → assert accepted.
- [x] `at3-concurrent-credit.spec.ts` (AT-3): Fire two simultaneous `POST /api/credit` requests for the same customer (balance ₹1,900, each requesting ₹150); assert exactly one succeeds and one fails.
- [x] `at4-credit-lockout.spec.ts` (AT-4): Enter wrong credit password 3 times; assert the staff member's credit actions are locked; assert an alert appears on the admin dashboard.
- [x] `at5-staff-privacy.spec.ts` (AT-5): Log in as Staff A; attempt to fetch Staff B's activity via UI navigation and direct API call; assert both return 403 or show no data.
- [x] `at6-late-cancel.spec.ts` (AT-6): Create a booking; cancel it 30 minutes before the slot; assert refund = 50% of advance.
- [x] `at7-happy-hour-boundary.spec.ts` (AT-7): Create a PER_MINUTE session starting at 15:45 IST and ending at 16:15 IST; assert the bill has two line items — 15 min at happy rate and 15 min at standard rate — and the total is correct.
- [x] `at8-split-validation.spec.ts` (AT-8): Finalise a bill; set a 50:50 split; assert share amounts sum to total; set an invalid split; assert validation error.
- [x] All 8 tests must pass with `npm run test:e2e`.

**Verification:** `npm run test:e2e` exits 0.

---

## Phase 10 — README and Final Polish

### Task 10.1 — README
- [x] Create `README.md` at the workspace root with:
  - **One-command setup:** `npm install && npm run db:setup && npm run dev`
  - **Demo credentials table:**

    | Role | Email | Password | Credit Password |
    |------|-------|----------|----------------|
    | Super Admin | admin@acelounge.com | Admin@123 | — |
    | Staff 1 | staff1@acelounge.com | Staff@123 | Credit@123 |
    | Staff 2 | staff2@acelounge.com | Staff@123 | Credit@123 |
    | Staff 3 | staff3@acelounge.com | Staff@123 | Credit@123 |
    | Staff 4 | staff4@acelounge.com | Staff@123 | Credit@123 |
    | Customer (Premium) | alice@example.com | Customer@123 | — |
    | Customer (Basic) | bob@example.com | Customer@123 | — |

  - **Seeded data highlights:** table states, booking states, credit entries, revenue history.
  - **Environment variables** reference to `.env.example`.
  - **Demo mode** instructions (`DEMO_MODE=true`).
  - **Tech stack** summary.
  - **Screen guide** with URLs for each major screen.

**Verification:** A team member following only the README can set up and run the app on a fresh machine.

---

### Task 10.2 — UI polish pass
- [x] Confirm all interactive elements have minimum 48×48 px touch targets.
- [x] Confirm table display screen text is readable from 2 metres (minimum 48px font for time values).
- [x] Confirm all status badges use the correct colours: Free (grey), Running (green), Warning (amber), Time Over (red), Paused (blue), Reserved (purple), Maintenance (dark).
- [x] Add `DEMO MODE` banner (yellow, dismissable) in root layout when `DEMO_MODE=true`.
- [x] Confirm the dark lounge theme (`#0d1117` background, `#2d6a4f` felt green accent) is consistent across all pages.
- [x] Run a lighthouse accessibility check; fix any critical issues (contrast ratio, label associations, focus order).

**Verification:** No critical accessibility issues. Visual consistency across all 15 screens.

---

### Task 10.3 — Final integration check
- [x] Run `npm run build` — zero TypeScript errors, zero build errors.
- [x] Run `npm run test:unit` — all unit tests pass.
- [x] Run `npm run db:setup` on a fresh database — seed completes without errors.
- [x] Manually walk through the demo flows:
  - Start a session, let it expire (DEMO_MODE), pay, confirm table returns to Free.
  - Issue credit up to ₹1,800, attempt ₹300 (blocked), pay ₹200.
  - Create a booking as a customer, cancel it late, confirm 50% refund.
  - Check admin dashboard shows revenue, activity log, and credit ledger.
- [x] Confirm all 8 Playwright acceptance tests pass end-to-end.

**Verification:** `npm run build` succeeds. All manual demo flows complete without errors. All acceptance tests pass.


---

## Phase 11 — Design System and Global Tokens

### Task 11.1 — Install fonts and lucide-react
- [x] Install `lucide-react` for consistent icons.
- [x] Add `Inter` and `Playfair Display` from Google Fonts to `app/layout.tsx`.
- [x] Update `globals.css` with the full v2.0 token set (Section 13.1), status badge classes, display-time class, focus ring utility.
- [x] Add `formatTimerDisplay()` helper to `lib/timer.ts` and a Vitest test covering the TIME_OVER overrun display fix.

### Task 11.2 — Reusable UI primitives
- [x] `components/ui/PasswordInput.tsx` — eye/eye-off toggle, 10 s auto-hide, `data-1p-ignore` variant for credit password, aria-labels, keyboard operable.
- [x] `components/ui/StatusBadge.tsx` — maps every TableStatus enum to its v2.0 pill style with human-readable label.
- [x] `components/ui/KPICard.tsx` — gold/green left border, label, value, trend arrow, sparkline SVG.
- [x] `components/ui/CircularProgress.tsx` — SVG ring with colour transition at 75% and 90%.
- [x] `components/ui/Skeleton.tsx` — pulse placeholder block.
- [x] `components/ui/EmptyState.tsx` — centered icon + heading + subtext.
- [x] `components/ui/AlertBanner.tsx` — severity-coloured, human-readable text (no raw enums/IDs), View + Dismiss buttons.
- [x] `components/ui/AdminNav.tsx` — collapsible sidebar with active-page highlight and mobile bottom bar.

---

## Phase 12 — Login Screen

### Task 12.1 — Redesign login page
- [x] Split layout: left brand panel (dark green gradient, logo in Playfair Display, tagline, billiard table illustration SVG) | right form panel.
- [x] On mobile: single column, brand panel collapses to compact header.
- [x] Replace plain `<input type="password">` with `<PasswordInput>`.
- [x] Smooth enter animation (opacity + translateY).
- [x] Add staff switch page to same design system.

---

## Phase 13 — Admin Dashboard

### Task 13.1 — Admin layout with sidebar
- [x] `components/admin/AdminLayout.tsx` — left sidebar (200px desktop, icon-only tablet, bottom sheet mobile), top bar with live clock, notifications bell, profile menu.
- [x] Active route highlighted in sidebar.
- [x] Wrap all `/admin/**` pages in this layout.

### Task 13.2 — KPI row
- [x] Fetch `/api/admin/revenue` for today's total, `/api/tables` for active count, `/api/admin/credit-ledger` for outstanding, `/api/bookings` for today's count.
- [x] Display 6 KPI cards with trend (compare yesterday) and 7-point sparkline.
- [x] Skeleton loaders while fetching.

### Task 13.3 — Live tables grid (admin)
- [x] Each table card: `StatusBadge`, `CircularProgress` (time used %), game type pill, customer name, elapsed and remaining, current estimated bill, membership badge if applicable.
- [x] Quick-action buttons: Open detail, Extend, Pause/Resume, End.
- [x] TIME_OVER cards pulse red border; WARNING cards pulse amber.
- [x] Empty state: "No active sessions — tables are free."

### Task 13.4 — Revenue chart + heatmap
- [x] SVG line chart (no external chart lib) for 7-day revenue, toggle to 30 days.
- [x] Table utilisation heatmap (hours × tables, colour by session density).
- [x] Empty state for both.

### Task 13.5 — Bottom rows
- [x] Recent activity feed: avatar initials, action label (human-readable, no raw enums), relative time + exact on hover.
- [x] Top customers by spend (last 30 days).
- [x] Customers with outstanding dues (sorted by amount).
- [x] Upcoming bookings (next 24 hours).

### Task 13.6 — Alerts panel
- [x] Human-readable alert text (design section 13.6 mapping).
- [x] Severity colours: red (Time Over, locked), amber (near limit), blue (voided).
- [x] "View" navigates to relevant screen; "Dismiss" calls ack API.
- [x] Fetch existing unacknowledged alerts on mount.

---

## Phase 14 — Reception Screen

### Task 14.1 — Redesign table cards
- [x] Large touch-friendly cards (min 160px tall on mobile).
- [x] `CircularProgress` ring prominently shown.
- [x] TIME_OVER: pulsing red card, prominent "Pay / Extend" CTA.
- [x] WARNING: amber pulse, "Manage" CTA with countdown.
- [x] Start modal redesigned to match system.

### Task 14.2 — Credit modal
- [x] Shows customer outstanding balance + remaining limit as a progress bar.
- [x] `PasswordInput` for credit password (autocomplete off, data-1p-ignore).
- [x] Lock state displayed clearly if staff is locked.

---

## Phase 15 — Table Display Screen

### Task 15.1 — Full-screen display redesign
- [x] Full bleed dark background with subtle radial felt-green gradient.
- [x] TIME_OVER: animated full-screen overlay — pulsing red ring, large text, smooth fade-in.
- [x] Running: large circular progress ring (SVG, > 300px diameter) with elapsed time inside.
- [x] WARNING: ring turns amber with pulse animation.
- [x] Table number and status in Playfair Display.
- [x] Overrun shown as `+MM:SS` in red (bug fix applied here).

---

## Phase 16 — Activity Log and Credit Ledger

### Task 16.1 — Activity log redesign
- [x] Sticky filter bar (action filter, staff picker, date range).
- [x] Zebra rows, avatar initials circle for staff.
- [x] Action labels human-readable (no raw SNAKE_CASE enums shown to user).
- [x] Relative time ("3 min ago") + exact ISO on hover via `title` attribute.
- [x] CSV export button.

### Task 16.2 — Credit ledger redesign
- [x] Same sticky filter and zebra rows.
- [x] Customer grouped rows with expandable detail.
- [x] Outstanding balance bar per customer (progress bar in row).
- [x] CSV export button.

---

## Phase 17 — Customer Portal

### Task 17.1 — Portal redesign
- [x] Membership card styled by tier (design section 13.8).
- [x] Remaining free hours shown as progress bar.
- [x] Outstanding balance shown prominently if > 0.
- [x] Session history with itemised bills expandable.

---

## Phase 18 — Seed Data Expansion

### Task 18.1 — Rich seed data
- [x] 25 customers across all tiers.
- [x] 30 days of completed sessions and payments across all 4 tables.
- [x] Credit entries: several active, one near the ₹2,000 limit.
- [x] Table states: Table 1 TIME_OVER (unpaid), Table 2 WARNING, Table 3 RUNNING, Table 4 RESERVED.
- [x] Upcoming bookings for the next 3 days.
- [x] 4 staff with varied audit log activity (50+ entries each).

---

## Phase 19 — Bug Fixes and Polish

### Task 19.1 — Timer display bug
- [x] In all client components, when `status === "TIME_OVER"`, show `+MM:SS` overrun (not elapsed).
- [x] Add Vitest test: `formatTimerDisplay` with TIME_OVER state returns correct `+` prefix and overrunMs value.

### Task 19.2 — Raw enum/ID cleanup
- [x] Search all client components for `.replace("_", " ")` or direct enum renders; replace with human-readable label maps.
- [x] Audit log action column: show friendly label ("Session started", "Payment taken", etc.).

### Task 19.3 — TypeScript check and build
- [x] `npx tsc --noEmit` — zero errors.
- [x] `npm run test:unit` — all 31+ tests pass (including new timer display test).
- [x] `npm run build` — clean production build.

---

## Phase 20 — Felt Theme, Layout Fixes, and Data Overhaul

### Task 20.1 — Global felt background
- [x] `globals.css` + `layout.tsx`: render `#felt-rail` (10px desktop / 4px mobile mahogany gradient border `#4A2A17`/`#2B160B` + brass `#B08D3C` hairline), `#felt-rail-inner` (6px dark green cushion strip), 4 pocket corner circles (`24px`, hidden < 768px), SVG `feTurbulence` noise, lamp glow, table markings watermark, vignette, and `prefers-reduced-motion` support.
- [x] Fix WCAG AA contrast tokens (`--color-text-secondary: #B8C7BC`, `--color-text-muted: #94A89B`).
- [x] Remove opaque `bg-base`/`bg-lounge-bg`/`#0A0D12` page wrappers so felt shows through on ALL screens (admin, reception, display, customer portal, login, switch).
- [x] Add `MiniTableHeader` SVG (green cloth, wooden rails, 6 pockets, coloured balls, status-coloured glow) and `Toast` provider.

### Task 20.2 — Shared PageContainer
- [x] `components/ui/PageContainer.tsx`: `max-w-[1360px] mx-auto w-full px-4 md:px-6 py-8`.
- [x] Apply identically across ALL pages: AdminDashboard, ActivityLogView, CreditLedgerView, SettingsView, all new Admin sub-pages, ReceptionGrid, BookingsView, CustomersView, CustomerDetailView, SessionDetailView, CustomerPortal.

### Task 20.3 — Revenue chart & dashboard order
- [x] Fix `/api/admin/revenue` to return `sessionCount` per day, heatmap matrix (hours × tables), and properly aggregate backdated payments.
- [x] Recharts `AreaChart` inside `ResponsiveContainer` (320px height) with `min-w-0` & `overflow-hidden`, `XAxis` (`tickMargin=14`, `height=36`, no overlap), `YAxis` (`width=56`, `₹1,20,000` Indian grouping, 4 gridlines), Tooltip with date + revenue + session count, 7d/30d toggle.
- [x] Reorder `AdminDashboard`: Greeting → 6 KPIs (count-up) → Alerts → Live Tables (MiniTableHeader) → Revenue Chart + Utilisation Heatmap → Activity feed + Outstanding dues + Upcoming bookings → Quick access.

### Task 20.4 — Progress ring fix
- [x] Include `bookedMs` in `TIMER_TICK` SSE broadcast (`lib/timer-job.ts`) so live ticks don't collapse to 100%.
- [x] Use `computeRingPct` in `ReceptionGrid`, `AdminDashboard`, and `Display` screen; handle open-ended per-hour (60-min window) and add unit tests in `tests/unit/ring.test.ts` & `tests/unit/timer.test.ts`.

### Task 20.5 — Activity log detail + filters
- [x] Shared `humaniseAuditDetail` mapper; every row has human-readable Detail; `::1` / `127.0.0.1` → `Reception PC`.
- [x] Filters: staff picker, action type, date range (`from`/`to`), and text search (`q`); exact timestamp on hover (`title`) and full date on second line; sticky header + pagination.

### Task 20.6 — Credit ledger enhancements
- [x] Filters: customer, staff, type (Credit/Repayment), date range (`from`/`to`).
- [x] Running balance column + Remaining limit bar per customer using active `RateConfig.creditLimitPaise`; ≥ 90% balance gets gold-red `Near limit` badge.

### Task 20.7 — Settings tabs & APIs
- [x] 6 tabs: Rates, Timing, Credit & Booking, Memberships, Staff, Tables.
- [x] ₹ prefix & unit suffixes, live effective rate preview, sticky bottom Save bar with unsaved-changes indicator + toast, Reset to defaults.
- [x] Add `/api/admin/staff` (GET/POST) and `/api/admin/staff/[id]/reset-password` (PATCH), plus `/api/tables/[id]/status` (PATCH) if missing.

### Task 20.8 — Sidebar expansion & working pages
- [x] Add working pages: `/admin/tables`, `/admin/customers`, `/admin/bookings`, `/admin/memberships`, `/admin/staff`.
- [x] Update `AdminNav`: Dashboard, Tables, Customers, Bookings, Credit Ledger, Memberships, Staff, Activity, Settings, Reception; 32px collapse button, tooltips when collapsed, zero badge overlap. Pass real `adminName` everywhere.

### Task 20.9 — Reception, Display, Portal, Login overhaul
- [x] Reception: real staff name in greeting, labelled `Switch staff` and `Logout` buttons, `.glass-dark` header, equal-height cards with MiniTableHeader, single large timer + small label (remove duplicate remaining), 2-column button grid, Table 4 (Reserved) shows customer, slot time, and `Check-in` button (`POST /api/bookings/[id]/run`).
- [x] Apply felt glass theme, `font-display` titles, `.felt-input`, button gradients, and toasts to `BookingsView`, `CustomersView`, `CustomerDetailView`, `SessionDetailView`, `StartSessionModal`, `CustomerPortal`, `Display`, `Login`, `StaffSwitch`.

### Task 20.10 — Idempotent 45-day seed data (`npm run seed`)
- [x] Add `"seed": "tsx prisma/seed.ts"` to `package.json`; make `prisma/seed.ts` idempotent.
- [x] Seed 45 days of non-zero daily revenue (backdated `createdAt`, weekends higher, evenings peak), 30 customers (6/8/8/8), 4 staff, 4 tables (TIME_OVER, WARNING, RUNNING, RESERVED with active booking), 15 bookings, 12 credit entries across distinct dates/times (Bob ₹1,800, George ₹1,900 near limit), 1 lockout event in Activity + alerts.

### Task 20.11 — Verification & Playwright responsive screenshots
- [x] `npx tsc --noEmit`, `npm run test:unit`, `npm run build`, `npm run seed`.
- [x] Playwright responsive tests at 1440, 1024, 768, 390 checking zero horizontal scroll/clipping/overlap, saving screenshots to `/docs/screenshots`.
