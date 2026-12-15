# The Ace Lounge — Snooker Lounge Management System

A full-featured demo management system for a snooker lounge: table timing, billing, bookings, memberships, staff credit control, and owner oversight.

---

## One-Command Setup

```bash
npm install && npm run db:setup && npm run dev
```

Then open **http://localhost:3000**

> **Requirements:** Node.js ≥ 18, npm ≥ 9

---

## Demo Credentials

| Role | Email | Password | Credit Password |
|------|-------|----------|----------------|
| Super Admin | admin@acelounge.com | Admin@123 | — |
| Staff 1 — Rahul Kumar | staff1@acelounge.com | Staff@123 | Credit@123 |
| Staff 2 — Priya Singh | staff2@acelounge.com | Staff@123 | Credit@123 |
| Staff 3 — Arjun Sharma | staff3@acelounge.com | Staff@123 | Credit@123 |
| Staff 4 — Meera Patel | staff4@acelounge.com | Staff@123 | Credit@123 |
| Kitchen | kitchen@acelounge.com | Staff@123 | — |
| Customer (Non-member) | alice@example.com | Customer@123 | — |
| Customer (Non-member, owes ₹1,800) | bob@example.com | Customer@123 | — |
| Customer (Starter) | charlie@example.com | Customer@123 | — |
| Customer (Starter) | diana@example.com | Customer@123 | — |
| Customer (Basic) | evan@example.com | Customer@123 | — |
| Customer (Premium) | george@example.com | Customer@123 | — |

---

## Seeded Data Highlights

| Item | Details |
|------|---------|
| Tables | Bhayandar: 7 tables (S1–S5, V1–V2) + Mira Road: 4 tables (M1–M4) |
| Branches | Super Admin can switch Bhayandar, Mira Road, or All branches |
| Rate | Separate active Standard/VIP cards. Standard frame singles ₹80, doubles ₹120; Happy-hour (10–16 IST): ₹60/₹90 |
| Completed sessions | 45 days of sessions, bills, and payments |
| Bookings | 2 future confirmed bookings |
| Credit | Bob owes ₹1,800 (use for AT-2 demo). Charlie owes ₹500. Diana owes ₹200 (₹300 less ₹100 repaid) |
| Customers | Exactly 40 customers; exactly 6 have dues, with George at ₹1,900 / near the ₹2,000 limit |
| Staff | 4 staff + 1 kitchen user; 30 days of attendance and one Bhayandar salary run |
| Food/stock | 25 menu items, 20 stock items, 2 low-stock items, and 30-day food order history |
| QR/offers | 3 start requests + 3 payment requests, 3 offers, stamp-card configuration |

---

## Demo Mode (Fast Timers)

Set `DEMO_MODE=true` in `.env.local` to run timers at 60× speed (1 real second = 1 simulated minute). A yellow banner appears in the UI.

```bash
# .env.local
DEMO_MODE=true
```

Then restart the dev server.

---

## Screen Guide

| URL | Description |
|-----|-------------|
| `/login` | Login for all roles |
| `/reception` | Staff table grid with live status |
| `/reception/session/[id]` | Active session detail + bill preview |
| `/reception/customers` | Customer list with credit badges |
| `/reception/switch` | Fast staff switch |
| `/admin` | Super Admin dashboard (live tables + alerts) |
| `/admin/activity` | Staff activity log with filters |
| `/admin/credit-ledger` | Full credit ledger |
| `/admin/settings` | Rate configuration |
| `/portal` | Customer self-service portal |
| `/display/[tableId]` | Public table display screen (for tablet near table) |
| `/kitchen` | Kitchen Live Orders board restricted to kitchen workflow |
| `/kitchen/kot/[id]` | Printable KOT view |
| `/reception/orders` | Staff counter food order entry |
| `/admin/menu` | Super Admin menu, availability, VIP-only and photo controls |
| `/reception/attendance` | Staff self-service check-in/out and own attendance |
| `/admin/attendance` | Super Admin full attendance and leave management |
| `/admin/salary` | Super Admin monthly salary runs, print/PDF slips, and mark-paid |
| `/admin/reports` | Daily reports, GST invoices, day close, exports, and Insights |

---

## Running Tests

```bash
# Unit tests (billing, credit, booking logic)
npm run test:unit

# End-to-end acceptance tests (requires running dev server)
npm run test:e2e
```

For the complete acceptance pass:

```bash
npm run test:unit
npm run test:readability
npm run test:e2e
npm run lint
npm run build
npm run seed
npm run seed
```

---

## Tech Stack

- **Next.js 14** App Router + TypeScript + Tailwind CSS
- **Prisma 7** ORM with SQLite (portable to PostgreSQL)
- **Server-Sent Events** for live table updates
- **Zod** for input validation, **argon2** for password hashing
- **Vitest** for unit tests, **Playwright** for e2e tests
- **PWA** — installable on Android, iOS, and desktop

---

## Environment Variables

See `.env.example` for all configuration options.

| Variable | Default | Description |
|----------|---------|-------------|
| `DATABASE_URL` | `file:./prisma/dev.db` | SQLite path |
| `SESSION_SECRET` | — | Required: 32+ char secret |
| `PAYMENT_PROVIDER` | `mock` | `mock` or `razorpay` |
| `TABLE_DEVICE` | `simulator` | `simulator` or `iot-relay` |
| `DEMO_MODE` | `false` | `true` = 60× timer speed |

## Phase 2 Billing

- New sessions use a four-step table/game, billing, player, and confirm flow.
- Player snapshots, 50:50, 70:30, loser-pays, and custom splits are available
  in the session and billing APIs. Custom shares are allocated exactly to paise.
- Standard tables use Standard rates; VIP tables use VIP rates and their minimum bill.
- Cash, UPI, card, full, and partial payments are supported. Credit payments
  require the existing staff credit password and remain limited to ₹2,000 per customer.
- Bills use immutable `ACE-<year>-<six-digit>` numbers per branch. Corrections create
  immutable credit notes. 80 mm and A4 invoice print views and WhatsApp text sharing
  are available from the paid session screen.

## Phase 3 Table QR

- Each table uses a signed, opaque, rotatable QR token. `/t/[token]` is the
  mobile-first public table page.
- Customers can submit PENDING start requests. Staff and Super Admin can approve
  or reject them in the reception/dashboard approval queue.
- Approved QR starts create server-side timers. QR food entry is recorded as an
  audited foundation request for the live order system.
- QR payment creates a PENDING/Awaiting approval request with a server-calculated
  outstanding amount, UPI deep link, and rendered QR. Only staff/admin approval
  creates a VERIFIED payment.

## Phase 4 Food and Kitchen

- Menu categories and 25 seeded items, 20 stock items, and stock recipes are branch-scoped.
- Staff/counter, Kitchen, and public QR orders create KOT and Live Orders.
- Stock is deducted atomically only when an order enters `PREPARING`; one deduction
  is enforced per order. Cancellation restores only the attributable deduction.
- Kitchen role is restricted to `/kitchen` and printable KOT views.
- Food is attached to the table bill with the branch food GST rate separate from table GST.

## Phase 5 Customers, Offers, and Rewards

- Customer profiles include visits, spend, dues, notes, tags, last visit, membership, and CSV export.
- Admin can create percentage or flat offers for table, food, or both, with weekday, time, tier, coupon, validity, and usage rules.
- Billing resolves membership, happy-hour, and offer discounts as a best-of winner; discounts never stack.
- Stamp cards award one stamp per qualifying paid session and two for Premium members. The default unlock is 10 stamps.
- Free-frame and flat stamp rewards are redeemable from customer profiles and the portal, with append-only audit records.

## Phase 6 Inventory

- `/admin/stock` provides stock items, suppliers, valuation, reorder alerts, and complete before/after movement history.
- `/reception/stock` lets Staff view stock and record purchase-in or wastage; wastage requires a reason.
- Only Super Admin can edit cost prices or perform manual stock adjustments.
- Food order stock deductions remain atomic, and cancellation restores only the original attributable deduction.
- Seed data contains 20 Bhayandar stock items, with Sugar and Maggie Noodles below reorder level.

## Phase 7 Staff, Attendance, and Salary

- Super Admin can assign staff or kitchen role, branch, base salary, optional attendance PIN, password reset, and account disable state.
- Staff and Kitchen use `/reception/attendance` for check-in/check-out. Optional PIN verification is enforced when configured.
- Attendance stores hours and late/early-leave flags. Super Admin can mark leave and view all branch attendance.
- Salary runs calculate attendance-based pay, advances, deductions, incentives, and net pay. `/admin/salary` supports printable/PDF slips and mark-paid.
- Staff and Kitchen can read only their own attendance. Full attendance and salary APIs/UI are restricted to Super Admin.
- Seed data includes four staff accounts, one kitchen account, 30 days of attendance, and a Bhayandar December 2026 salary run.

## Phase 8 Reports, Day Close, and Insights

- `/admin/reports` provides branch/date daily totals, opening/closing, sessions, table/food revenue, payment split, credit, discounts, refunds, voids, staff totals, top tables, and VIP/Standard utilization context.
- Day close compares counted and expected cash, creates an immutable close snapshot, locks the day, and records an audited reopen reason.
- GST reporting lists invoices, 18% table GST, 5% food GST, CGST/SGST, monthly-style totals, and CSV/PDF print exports.
- Rule-based Insights cover peak/quiet hours, utilization, weekly trend, customer gaps, credit risk, food margin, staff patterns, idle tables, low stock, and three suggested actions.
