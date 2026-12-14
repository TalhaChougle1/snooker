# Visual overhaul task checklist

Business rules are unchanged; these tasks cover presentation, layout, and
deterministic demo data only.

## Exact supplied pool background

- [x] Copy the user's supplied pool-hall image unchanged to
  `public/pool-table-background.png` and verify the source and copy have the
  same SHA-256 hash.
- [x] Use one fixed, decorative `PoolBackground` component mounted in the root
  layout; remove the previous inline-SVG table and props.
- [x] Preview the image alone at `/dev/background`; use a full-bright image on
  login and table display, with a masked scrim on other app views.
- [x] Refresh preview, login, dashboard, reception, and display screenshots
  under `docs/screenshots`; responsive Playwright coverage passes.
- [x] Production build and all 51 unit tests pass; changed TypeScript files
  pass ESLint.

## Previous snooker background (superseded)

- [x] Add the reusable inline-SVG `SnookerBackground` with a full setup,
  mahogany rails, six pockets, cushions, markings, cloth texture, lamp lighting,
  vignette, dimming, props, portrait rotation, and reduced-motion behavior.
- [x] Add `/dev/background` as a standalone, full-brightness preview without
  changing the root layout or any existing page background.
- [x] Inspect and approve the preview at 1440×900, 1920×1080, and portrait
  mobile before global integration.
- [x] Mount once in the root layout, remove conflicting legacy background
  layers, and apply route-specific brightness for login/display.
- [x] Save login, dashboard, reception, and display screenshots after global
  integration.

- [x] Apply fixed snooker-felt background, lamp, markings, vignette, rails, and
  responsive pockets globally.
- [x] Apply glass surfaces, readable contrast, status-aware table headers,
  typography, reduced-motion handling, and hide the Next.js dev indicator.
- [x] Use the shared page container for admin, reception, display, and portal
  content.
- [x] Align the dashboard sections and render responsive 7/30-day revenue and
  utilization charts.
- [x] Calculate table progress rings from elapsed and booked time; cover ring
  edge cases with unit tests.
- [x] Fix reception cards, reserved-table details, staff greeting, and labelled
  staff-switch/logout actions.
- [x] Add activity details, source labels, filters, exact timestamps, sticky
  headings, and pagination.
- [x] Add credit filters, running balances, per-customer limit bars, and
  near-limit highlighting.
- [x] Organize settings into tabs with unit-aware inputs, rate preview, reset,
  unsaved state, save bar, and action feedback.
- [x] Add working admin navigation items for tables, customers, bookings,
  memberships, and staff.
- [x] Seed 45 days of revenue/activity, 30 customers, four staff, four tables,
  bookings, credit entries, and a lockout event idempotently.
- [x] Add responsive Playwright coverage and save viewport screenshots under
  `docs/screenshots`.
- [x] Run the production build, unit suite, and responsive Playwright suite; all
  viewport assertions pass and screenshots are saved under `docs/screenshots`.

## Phase 2 - Session, Split, and Billing

- [x] Implement the four-step New Session flow and session player management.
- [x] Add exact paise split allocation, VIP minimum bills, GST snapshots, and
  full/partial/credit payments with the existing ₹2,000 password-controlled credit limit.
- [x] Add immutable per-branch bill numbers, credit-note corrections, 80 mm/A4
  invoices, WhatsApp sharing, and a print adapter.

## Phase 3 - Table QR and Customer Phone Flow

- [x] Add signed, non-guessable, rotatable table QR tokens.
- [x] Create the public `/t/[token]` mobile table page.
- [x] Add PENDING start requests with staff/admin one-tap approval.
- [x] Add customer food and payment request entry points.
- [x] Add UPI deep links and rendered payment QR codes.
- [x] Add Awaiting approval payment records and approve/reject APIs.
- [x] Recalculate QR amounts server-side and never mark them paid before approval.
- [x] Add public-route throttling and narrow public SSE payloads.
- [x] Add QR start/payment pending counts to staff and admin dashboards.

## Phase 7 - Staff, Attendance, and Salary

- [x] Add branch-scoped staff/kitchen role, branch assignment, base salary, PIN, and disable UI/API.
- [x] Add staff check-in/check-out, late/early flags, leave marking, and own-attendance API/UI.
- [x] Add monthly salary runs, attendance pay, advances, deductions, incentives, printable/PDF slips, and mark-paid.
- [x] Restrict full attendance and salary to Super Admin and protect staff/cross-branch reads.
- [x] Seed four staff, one kitchen user, 30 days attendance, and one salary run.
- [x] Add salary, attendance flag, staff isolation, branch integration unit tests.
- [x] Unit tests, lint, and production build validate successfully.
