# The Ace Lounge Operations Suite - Requirements

## 1. Scope

Extend the existing The Ace Lounge application without rebuilding it. Preserve all current behavior, including ₹2,000 customer credit limits, staff credit passwords, three-wrong-password lockout, append-only audit logging, staff isolation, server-side timers, Time Over locking, memberships, bookings, and the pool-hall visual system.

Payments, SMS, printers, QR encoding, and lights may remain simulated behind provider interfaces. Customer-facing and staff-facing flows must be complete with demo data and no placeholder or "coming soon" buttons.

## 2. Readability and Accessibility

- Text and numbers must be readable over the pool photograph on every screen.
- Main text panels use an opaque dark surface of at least `rgba(5,16,12,0.88)`. The sidebar and top bar use at least `rgba(4,12,9,0.94)`.
- A dark green-black scrim covers app pages. The scrim opacity is 55-65%, with additional darkening behind the main content column.
- The scene may remain visible in the edges, gutters, and card gaps. It must not be visible through any text surface.
- The scene is desaturated and darkened. Bright balls and highlights must not be located behind text.
- The hero 8-ball stays in a left/bottom edge area outside the content column. The 9-ball is removed from behind alerts or moved outside content.
- Primary text is `#F4F7F5`; secondary text is `#B8C7C0`. Body text is at least 16px and labels at least 14px. Small text uses weight 500; table headers and card titles use weight 600.
- Money and timer values use tabular numerals. KPIs are at least 20px and table timers at least 28px.
- Status colors: red `#FF6B6B`, amber `#FFC857`, green `#3DDC97`.
- The login and table display pages may show the scene more brightly, but cards and time-over messages remain on dark surfaces.
- Add a background-intensity setting: Off (solid dark green), Subtle (default), and Full (login/display only). More-contrast and reduced-motion preferences are respected; More automatically selects Off.
- Raw IDs and enum codes must never appear in the interface. Alerts show meaningful names, for example `Table 2 · Bob Nair`.
- Playwright captures every main page at 1440px and 390px. Automated axe-core checks fail on WCAG AA text contrast below 4.5:1 for body text and 3:1 for large text.

## 3. Tables and Branches

- Add exactly seven Bhayandar tables: S1-S5 as Standard names "Table 1" through "Table 5", and V1-V2 as VIP names "VIP 1" and "VIP 2".
- Separate Standard and VIP rate cards include frame, minute, hour, singles/doubles, and happy-hour rates.
- VIP has a configurable minimum bill, default advance of 100%, Premium access discount, Starter/Basic surcharge, and member-tier booking priority with configurable booking windows.
- VIP cards use a gold badge and distinct visual treatment. Standard and VIP sections appear on dashboard, reception, and display pages.
- Every table includes maintenance status, light-device mapping, signed QR token, and display route.
- Seed two branches:
  - The Ace Lounge, Bhayandar: seven tables.
  - The Ace Lounge, Mira Road: four tables.
- Operational records are branch-scoped. Super Admin can switch branches or use All branches; Staff and Kitchen are bound to one branch and cannot query or receive events for another branch.

## 4. Club Profile and Branding

- Settings > Club manages club name, address, phone, GSTIN, logo, brand accent, and invoice footer.
- Logo and club details appear on login, sidebars, customer portal, bills, and reports.
- Logo uploads accept PNG/JPG/WebP, maximum 1 MB, server validation, re-encoding, and safe storage.
- English/Hindi dictionaries cover all main screens through a language toggle.

## 5. Counter Sessions

- The New Session flow requires at most four taps from table selection through start:
  1. Select table and game type.
  2. Select billing mode and booked duration.
  3. Add an existing customer, new customer, or walk-in.
  4. Confirm.
- Players can be added or removed during a session. A player has name, optional phone, and optional membership.
- A single-player session has no unnecessary split screen.
- Multi-player splits support 50:50, 70:30, loser pays, and custom ratios. Every custom split has shares totaling exactly 100% and the payable total exactly to paise.

## 6. Billing

- Supports full, partial, and credit payments. Credit stays within ₹2,000 and requires the staff credit password.
- Minimum bill applies per table type and per session and is shown explicitly as "Minimum bill applied".
- Bills show table time, rate used, happy-hour portion, best-of membership discount or offer, food items, GST, round-off, total, payment methods, and per-player shares.
- Bill numbers use per-branch immutable series `ACE-2026-000001`. Corrections use credit notes.
- Bills are printable as 80 mm thermal and A4 invoices. A WhatsApp-share text link is provided.

## 7. Table QR and Customer Phone Flow

- Tables use signed, non-guessable QR tokens. Admin can rotate a token.
- `/t/[token]` is public and mobile-first. It shows only that table's status and allowed open-session information.
- A customer can request a start, order food/drinks, and initiate payment.
- Start requests enter PENDING. Staff approve in one tap. Admin may allow members with approved prepaid balance to auto-start.
- UPI uses `upi://pay?pa=<VPA>&pn=<club>&am=<amount>&tn=<bill>`, plus a rendered payment QR.
- An I have paid action creates Awaiting approval. Super Admin or configured staff confirms/rejects it.
- Pending approval and pending request counts appear on the dashboard.
- Public routes are rate-limited, signed, and cannot return another table, session, or customer.
- Never trusts QR-client totals or payment success.

## 8. Food and Kitchen

- Menu supports categories, prices, GST percentages, veg/non-veg, photos, availability, stock links, and VIP-only items.
- Order sources are staff, counter, and QR.
- Live order states are New, Preparing, Ready, Served, and Cancelled with a reason.
- Every order creates a printable KOT. `/kitchen` is a Kitchen-role screen showing only Live Orders and KOT.
- Food is added to a table bill or issued as a separate food bill with separate GST.
- Order and stock changes are append-only audited.

## 9. Customers, Offers, and Rewards

- Customer profiles include phone, tier, visit/spend history, dues, notes, last visit, and tags.
- Search/filter and CSV export are provided. Staff cannot see another staff's actions.
- Offers support percentage/flat discounts, table/food/both applicability, weekdays, time windows, tier restrictions, usage limits, coupons, and validity.
- Membership, offer, and happy-hour discounts use a best-of rule, never stacking.
- Stamp cards award one stamp per qualifying paid session, or two for Premium. Reward unlocks after a configurable count (default 10).
- Rewards use a free frame or flat discount and all redemptions are logged.

## 10. Inventory

- Stock items include unit, stock count, reorder level, cost price, and supplier.
- Purchase-in, wastage, and manual adjustment flows exist. Adjustments require a reason.
- Food sales deduct linked recipe stock. Low stock appears on the dashboard and in reports.
- Staff can view and record wastage. Only Super Admin edits cost prices or performs manual adjustments.

## 11. Staff, Attendance, and Salary

- Admin creates/disables staff, resets passwords and credit passwords, assigns role/branch, and manages attendance leaves.
- Attendance supports check-in/out, optional PIN, hours, late/early flags, and leave marking.
- Salary uses monthly base salary, attendance, advances, deductions, and incentives. PDF slips and mark-paid actions are available.
- Salary and full attendance are Super Admin only. Staff see only their own hours/check-in/out.

## 12. Reports

- Daily reports show opening/closing, sessions, table/food revenue, payment split, credit, discounts, refunds, voids, staff totals, top tables, and VIP/Standard split.
- Day close compares counted cash with expected cash and locks the day. Reopening requires a logged reason.
- Past-day history includes session and bill drill-down.
- GST reports show taxable values, CGST/SGST, invoice lines, HSN/SAC, monthly totals, and CSV/PDF exports.
- Default GST is 18% for tables and 5% for food. Settings provide tax-inclusive or tax-exclusive entry and a CA confirmation notice.
- Reports filter by branch and date range and support CSV export.

## 13. Insights

Provide rule-based dashboard/Insights cards for peak/quiet hours, VIP/Standard utilization, weekly revenue trend, customer visit gaps, credit risk, top/low-margin foods, staff discount/credit patterns, idle tables over 30 minutes, and three suggested actions.
Each card links to supporting data.

## 14. Subscription

The demo subscription page shows plan, renewal date, table/staff/branch usage, invoice history, and mock checkout/upgrade.

## 15. Security and Audit

- Every user action writes staff, branch, timestamp, IP/device, and before/after values to append-only audit storage.
- Every API route, live event, and server action performs server-side authorization.
- Zod validates every public and authenticated input, including upload metadata and content.
- CSRF protection is required for state-changing requests.
- Credit password lockout and ₹2,000 limits remain unchanged.
- Every password field provides show/hide eye toggle.
- Role/resource tests cover Staff A vs Staff B, Kitchen, Customer, and public QR scope.

## 16. Seed Data

`npm run seed` is idempotent and produces:
- 7 Bhayandar tables with live Time Over, Running, VIP Running, and Reserved states.
- 40 customers, 6 with dues, and 1 near ₹2,000 due.
- 45 days of sessions/bills/payments and 30 days of food orders.
- 25 menu items and 20 stock items, including 2 below reorder.
- 4 staff with 30 days attendance and one salary run.
- 1 kitchen user.
- 3 offers, stamp-card config, 6 QR request/payment records, and both branches.
- Demo logins for Admin, Staff 1-4, Kitchen, and Customer.

## 17. Acceptance Criteria

1. Every main page passes axe AA contrast checks at 1440px and 390px on Subtle.
2. VIP sessions use VIP rates and minimum bill; Standard sessions do not.
3. Player shares add exactly to 100% and the bill total to paise.
4. QR start request is staff-approved and starts a timer.
5. QR payment remains Awaiting approval until owner/staff confirmation; tampered token/amount is rejected.
6. QR food orders appear live in Kitchen and Live Orders; stock decreases atomically.
7. ₹1,900 due cannot receive ₹200 additional credit.
8. Staff A cannot read Staff B's attendance, salary, or activity through UI/API.
9. GST report totals match invoices and CGST equals SGST.
10. Day close shows the counted-vs-expected difference and locks the day.
11. Mira Road staff cannot read Bhayandar data.
12. No raw IDs or enum codes appear in UI.
