# The Ace Lounge Operations Suite - Design

## 1. Architecture

The implementation remains an incremental Next.js App Router application. Existing routes, Prisma data access, Tailwind components, provider abstractions, and SSE live events remain in place.

### Existing foundations
- Next.js 16 App Router and React 19
- Prisma 7 with SQLite
- Zod input validation
- Argon2 authentication
- SSE table events
- Tailwind CSS and shared UI components
- Vitest and Playwright

### New boundaries
- `lib/branches/*`: branch context and authorization
- `lib/billing/*`: bill calculation, split, GST, credit, and immutable numbering
- `lib/qr/*`: QR signing, token rotation, public-route throttling
- `lib/orders/*`: order state machine and stock reservation/deduction
- `lib/reports/*`: daily/GST report calculations
- `lib/integrations/*`: SMS, printer, payment, IoT, and WhatsApp abstractions
- `lib/i18n/*`: English and Hindi dictionaries
- `lib/audit/*`: append-only action writer
- `components/operations/*`: shared operation-suite UI

## 2. Data Model

Prisma migrations add the following concepts while preserving existing models.

### Branching
Add `Branch` and `branchId` to all operational models, including:
- Table
- TableSession
- Bill
- Payment
- Customer-related operational records
- Booking
- RateConfig
- MenuItem
- StockItem
- Order
- Staff and attendance records
- Reports and settings

Branch fields use explicit indexes. Staff and Kitchen users are limited to their assigned branch. Super Admin sessions carry an optional selected branch or All branches.

### Tables and light devices
Extend `Table` with:
- `type`: `STANDARD | VIP`
- `code`
- `qrTokenId`
- `lightDeviceId`
- `minimumBillPaise`
- `vipAdvancePct`
- `maintenanceReason`

Table names and status codes are never returned as raw public identifiers in UI text.

### Club profile
Add `ClubProfile` scoped to branch:
- name
- address
- phone
- gstin
- logoPath
- brandAccent
- invoiceFooter
- gstTablePct
- gstFoodPct
- taxMode

### Rate cards
Extend the active rate model with `tableType`, while retaining the existing active-rate behavior. Store the full resolved rate snapshot on session creation:
- frame/minute/hour singles/doubles
- happy-hour equivalents
- VIP minimum bill
- happy-hour window
- GST
- membership/VIP rules

### Session players and splits
Add `SessionPlayer`:
- sessionId
- customerId
- displayName
- phone
- membershipSnapshot
- join/leave timestamps
- billSharePct

Add `SessionSplit`:
- one row per player
- sharePaise
- payerRole
- immutable after session payment

### Billing and GST
Add an immutable `BillNumberSequence` by branch and fiscal year. Bill records include:
- immutable bill number
- taxable table amount
- taxable food amount
- CGST/SGST
- discount
- round-off
- minimum-bill indicator
- status
- snapshot of club and rate details

Payment records support full/partial/credit, method, amount, approval state, and staff.

### QR and public requests
Add `TableQrToken`:
- random token secret
- active date
- revoked date
- table relation

Add `PublicStartRequest`, `QrPaymentRequest`, and `QrActionAudit`:
- table/session
- request status
- client amount as untrusted submitted data
- server-calculated amount
- approver
- expiry

No public route uses table/IDs from free-form client input to determine an amount or session.

### Food and stock
Add `MenuCategory`, `MenuItem`, `MenuItemStockRecipe`, `StockItem`, `StockMovement`, `FoodOrder`, `FoodOrderLine`, and `Kot`.

Food orders are transactional. A Preparing or higher state deducts stock once; cancellation restores only stock still attributable to that order. Stock movements carry reason, actor, branch, and before/after quantity.

### Offers and rewards
Add `Offer`, `OfferUsage`, `StampCardConfig`, `CustomerStampCard`, and `StampEvent`.

Offer evaluation returns one winner:
1. membership discount
2. happy-hour discount
3. coupon/offer discount

The best-of winner is the only discount applied. Reward redemption creates an audit entry and a bill credit/discount line.

### Staff, attendance, and salary
Add branch-scoped `StaffProfile`, `AttendanceEntry`, `LeaveEntry`, `SalaryRun`, and `SalarySlip`.
Salary and attendance routes enforce branch and role before loading data.

### Reports and day close
Add `DayClose` with expected cash, counted cash, difference, status, reopen reason, and immutable close data.
Add report snapshots only where needed for audit; live reports query committed operational records.

### Audit
Audit remains append-only. Add structured fields:
- actorId
- actorName
- role
- branchId
- action
- entityType
- entityId
- ipAddress
- device
- beforeJson
- afterJson
- timestamp

## 3. Authorization

Use the existing server session as the identity source. Every server route obtains a scoped actor through one authorization helper:
- authenticated role
- assigned branch
- selected branch
- permissions

### Role matrix
- Super Admin: all branches and all permitted operations
- Staff: assigned branch operations, customer operations, billing, approved credit, stock view/wastage
- Kitchen: Live Orders and KOT only
- Customer: own customer profile and allowed QR table interactions
- Public QR: table status and exact public-session summary only

No event stream is exposed without actor and branch filters. Public display and QR event streams use narrow payload fields.

## 4. Readability System

The global pool scene remains decorative. `PoolBackground` gains route-aware modes:
- Off: solid dark green
- Subtle: 55-65% scrim and extra content-column darkening
- Full: login/display only

The UI uses a global 18px desktop and 16.5px mobile base root. The existing CSS text scaling is slightly moderated to prevent disproportionate text growth.

All cards, alerts, modals, table rows, headers, forms, and text blocks require an opaque dark surface. The existing glass utility is upgraded to at least `rgba(5,16,12,0.88)`, and top/sidebar surfaces to `rgba(4,12,9,0.94)`.

`useContrastPreference` detects `prefers-contrast: more` and forces Off. The saved Background intensity setting is stored per staff profile and defaults to Subtle.

## 5. Component Changes

### Shared shell
- New sidebar groups: Overview, Sales, Stock, Team, Reports, Account
- Mobile navigation remains a drawer
- Kitchen and Staff receive filtered navigation
- Desktop title, clock, actions, and profile are surfaces

### Table components
- Standard and VIP sections
- Card/table status
- Gold VIP treatment
- Maintenance overlay
- 28px+ timers
- Light/QR route actions

### Operations
- New Session Modal
- Player Manager
- Split Editor
- Bill Preview
- Payment Drawer
- QR Approval Queue
- Live Orders Board
- KOT Print View
- Kitchen Display
- Stamp Card
- Inventory Movement
- Attendance/Salary components

## 6. Server Modules

### Pricing
`resolveSessionRates(tableType, billingMode, gameType, timestamp)` validates table and returns a snapshot.
`calculateTableAmount(session, now)` is server-only and used for live and final bills.
`calculateMinimumBill(tableType)` applies the table/session minimum.

### Players and splitting
`validateAndNormalizeShares(players, configuredShares)` ensures exact 100% and paise allocation with the largest-remainder method.

### Payments
`createPayment` verifies method, amount, outstanding balance, credit password, and branch.
`confirmQrPayment` recalculates server amount and marks bill paid only after owner/staff approval.

### QR
QR payload contains only a signed opaque token. Public route checks branch, token validity, status, expiry, and rate limit.

### Food
`createFoodOrder` validates table access and stock; `transitionOrder` performs state validation and stock movement transactionally.

### GST
Prices may enter inclusive or exclusive. Server conversion stores net, GST, and gross to paise.

## 7. Public Routes

- `/t/[token]`: public mobile table page
- `/kitchen`: authenticated Kitchen role
- `/display/[tableId]`: public display

Public token routes do not accept raw table IDs for reads or actions. Event payloads are allowlisted.

## 8. Live Updates

SSE remains the existing transport. Channel rules:
- `/api/events`: authorized staff/admin branch stream
- `/api/events/display/[tableId]`: display route
- `/api/events/kitchen/[branchId]`: Kitchen only
- `/api/events/public/[token]`: QR table public summary only

## 9. Simulated Integrations

Provider interfaces isolate external behavior:
- `PaymentProvider`: mock UPI and card methods
- `SmsProvider`: mock or future gateway
- `PrinterProvider`: HTML/thermal print adapter
- `LightProvider`: mock/IoT relay
- `WhatsAppProvider`: share-link generator

All external calls are behind environment-selected adapters and are auditable.

## 10. Uploads

Logo upload uses `multipart/form-data`, type allowlist, 1 MB limit, magic-byte validation, server re-encoding, and local storage under branch-scoped paths. Menu photos use the same pattern with a size limit configured by settings.

## 11. Testing

- Unit tests: minimum bill, split precision, GST, credit limit, pricing, offer winner, stock movements, QR signatures
- Integration tests: role × branch × resource and all write routes
- Playwright: desktop/mobile screenshots and main-flow acceptance tests
- Axe-core: every main page at 1440 and 390, Subtle mode
- Visual: no text over bokeh, photo, or bright ball

## 12. Migration Strategy

Implement in additive phases:
1. Add branch and profile types.
2. Backfill Bhayandar data.
3. Create Mira Road branch and data.
4. Extend existing tables/sessions/bills.
5. Add subsequent feature tables.

Old routes remain runnable throughout. Seed is rerunnable and uses stable demo identifiers with conflict-safe upserts.
