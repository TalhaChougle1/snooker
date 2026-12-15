# The Ace Lounge Operations Suite - Build Tasks

# The Ace Lounge Operations Suite - Build Tasks

The project is built in explicit phases. No phase starts until the previous checkpoint is approved. Every phase keeps the app runnable.

## Phase 0 - Readability Pass

- [x] Raise `PoolBackground` scrim to 55-65% on app pages.
- [x] Add extra darkening behind the main content column.
- [x] Move/darken 8-ball placement and remove the 9-ball from text regions.
- [x] Upgrade glass surfaces and top/sidebar surfaces to specified opacity.
- [x] Set primary/secondary text colors and minimum body/label sizes.
- [x] Add background intensity profile setting.
- [x] Detect `prefers-contrast: more` and force Off mode.
- [x] Replace raw ID/enum display strings found in alerts and tables.
- [x] Add Playwright screenshot capture at 1440px and 390px.
- [x] Add axe-core AA text checks and fail the acceptance command on violations.

### Phase 0 checkpoint
- [x] Login, dashboard, reception, display, customer portal, and admin screens pass.
- [x] Desktop/mobile screenshots are saved.
- [x] Production build and existing unit tests pass.

## Phase 1 - Tables, Branches, Club Profile

- [x] Add branch and club profile Prisma models.
- [x] Add table type, code, QR token mapping, light mapping, and VIP minimum fields.
- [x] Seed Bhayandar 7-table and Mira Road 4-table branches.
- [x] Add Standard/VIP separate rate cards.
- [x] Backfill existing data to Bhayandar.
- [x] Add branch switcher and All branches for Super Admin.
- [x] Group dashboard, reception, and display tables.
- [x] Add Club settings, upload, logo, accent, GST, and invoice footer.
- [x] Add i18n foundation dictionaries for English/Hindi.
- [x] Add branch authorization tests.

### Phase 1 checkpoint
- Seven Bhayandar tables and two branches work end to end.
- Seed is idempotent.
- Existing screens show real branch/table counts.

## Phase 2 - Session, Split, and Billing

- [x] Add New Session counter flow with <=4 taps.
- [x] Add session player add/remove and membership snapshot.
- [x] Add split editor and paise-precise validation.
- [x] Add VIP minimum bill and minimum-bill indicator.
- [x] Add snapshot pricing and happy-hour/GST calculations.
- [x] Add full, partial, and credit payment flows.
- [x] Preserve staff credit password and ₹2,000 limit.
- [x] Add immutable bill numbers and credit-note correction.
- [x] Add 80 mm and A4 invoice views.
- [x] Add WhatsApp share text and print adapter.

### Phase 2 checkpoint
- Standard/VIP pricing tests pass.
- Split total/paise tests pass.
- Credit and minimum-bill acceptance flows pass.

## Phase 3 - Table QR and Customer Phone Flow
-
- [x] Add signed/rotatable table QR tokens.
- [x] Create `/t/[token]` public mobile page.
- [x] Add PENDING start requests and one-tap approval.
- [x] Add QR food/payment entry points.
- [x] Add UPI link and rendered QR.
- [x] Add Awaiting approval queue and approve/reject actions.
- [x] Recalculate all accepted amounts on the server.
- [x] Add public-route rate limiting and narrow SSE payloads.
- [x] Add QR pending counts to dashboard.

### Phase 3 checkpoint
- [x] QR start requests can approve into server-side timers.
- [x] QR payments remain awaiting approval until staff/admin confirmation.
- [x] Tampered and revoked QR values fail server validation.
- [x] Public QR reads and SSE return narrow table-safe payloads.

### Phase 3 checkpoint
- QR request/approval starts a timer.
- QR payment cannot be confirmed before approval.
- Tampered token/amount tests fail.

## Phase 4 - Food, Live Orders, KOT, and Kitchen

- [x] Add menu category/item models and admin UI.
- [x] Add menu photos and availability/VIP-only controls.
- [x] Add stock recipes and atomic stock deduction.
- [x] Add staff/counter/QR order entry.
- [x] Add order state machine and Live Orders SSE board.
- [x] Add cancellation reasons and audit entries.
- [x] Add KOT generation and print view.
- [x] Create Kitchen role and `/kitchen`.
- [x] Add food bills, separate GST, and table-bill attachment.

### Phase 4 checkpoint
- [x] QR/staff food order reaches Live Orders and Kitchen.
- [x] Stock deduction and cancel restoration pass.
- [x] Kitchen cannot access non-Kitchen resources.

## Phase 5 - Customers, Offers, Rewards

- [x] Expand customer profile, tags, history, dues, and filters.
- [x] Add CSV export.
- [x] Add offer create/edit/usage rules.
- [x] Implement best-of membership/happy-hour/offer resolution.
- [x] Add stamp-card configuration and customer card UI.
- [x] Add Premium two-stamp behavior and reward redemption.
- [x] Audit offer and reward actions.

### Phase 5 checkpoint
- [x] Tier and offer rules produce one discount only.
- [x] Stamp/reward flow works on portal and counter.

## Phase 6 - Inventory

- [x] Add stock item and supplier UI.
- [x] Add purchase, wastage, and adjustment flows.
- [x] Add stock movement history and before/after values.
- [x] Add reorder alerts and valuation report.
- [x] Restrict cost/adjustment actions to Super Admin.

### Phase 6 checkpoint
- [x] Stock, recipes, valuation, and alert flows reconcile.

## Phase 7 - Staff, Attendance, and Salary

- [x] Add staff role/branch management.
- [x] Add attendance check-in/out and optional PIN.
- [x] Add late/early flags and leave marking.
- [x] Add monthly salary calculations and advances/deductions/incentives.
- [x] Add salary slips and mark-paid.
- [x] Restrict salary and full attendance to Super Admin.

### Phase 7 checkpoint
- [x] Staff isolation tests pass.
- [x] Salary and attendance API/UI pass.

## Phase 8 - Reports, Day Close, and Insights
-
- [x] Add daily report and payment/staff/table breakdown.
- [x] Add day close counted-vs-expected workflow.
- [x] Lock closed days and add audited reopen.
- [x] Add GST invoice list, CGST/SGST, monthly totals, and CSV/PDF exports.
- [x] Add branch/date-range report filters.
- [x] Add rule-based Insights cards and supporting links.
- [x] Add idle-table and low-stock alerts.

### Phase 8 checkpoint
- Day close and GST totals reconcile.
- Mira Road and Bhayandar reports are isolated.
- Unit and branch integration coverage passes.
- CSV/PDF exports and report UI are available.

## Phase 9 - Subscription, i18n, Polish

- [x] Add demo subscription, usage, invoices, and mock upgrade.
- [x] Complete English/Hindi dictionaries on all main screens.
- [x] Complete 1440, 1024, 768, and 390 responsive pass.
- [x] Save final screenshots under `docs/screenshots`.
- [x] Run full unit, e2e, lint, and build checks.
- [x] Update README and seed documentation.

### Phase 9 checkpoint
- [x] All acceptance criteria pass.
- [x] Demo logins and seed data are complete.
- [x] Final screenshots and flows are validated.
