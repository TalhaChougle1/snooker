# The Ace Lounge — Design

**Version:** 3.1  
**Date:** 2026-12-13  
**Depends on:** requirements.md v1.0  
**Changelog:** v3.1 completes the Snooker-Felt visual overhaul across all screens (admin, reception, display, customer portal), adds MiniTableHeader SVG, Toast notifications, Admin sub-pages (Tables, Customers, Bookings, Memberships, Staff), Dashboard heatmap & bottom widgets, Activity Detail humanisation & filters, Credit Ledger filters & running balance/limit bars, Settings 6-tab layout with live preview & sticky save bar, and 45-day idempotent seed data.

---

## 1. Architecture Overview

```
┌─────────────────────────────────────────────────────────────────┐
│                        Browser / PWA                            │
│  Staff UI  │  Admin UI  │  Customer Portal  │  Table Display    │
└──────────────────────────┬──────────────────────────────────────┘
                           │  HTTPS + SSE
┌──────────────────────────▼──────────────────────────────────────┐
│                   Next.js App Router (Node.js)                  │
│                                                                 │
│  Route Handlers (app/api/**)                                    │
│    └─ Auth middleware → Role guard → Zod parse → lib/* call     │
│                                                                 │
│  Server Components (data fetch, no client state)                │
│  Client Components (SSE subscription, forms, timers display)    │
│                                                                 │
│  SSE Manager (lib/sse.ts)                                       │
│    └─ Per-role filtered event streams                           │
│                                                                 │
│  Business Logic (lib/*)                                         │
│    billing · credit · timer · booking · audit · membership      │
│                                                                 │
│  Provider Layer                                                 │
│    PaymentProvider (mock | razorpay)                            │
│    TableDevice     (simulator | iot-relay)                      │
└──────────────────────────┬──────────────────────────────────────┘
                           │  Prisma Client
┌──────────────────────────▼──────────────────────────────────────┐
│              SQLite (dev) / PostgreSQL (prod)                   │
└─────────────────────────────────────────────────────────────────┘
```

---

## 2–12. (unchanged — see v1.0)

> Sections 2–12 (Database Schema, Business Logic Layer, Provider Interfaces, SSE Architecture, API Route Map, Screen Inventory, Authentication Flow, PWA Configuration, Seed Data, Environment Variables, Build Order) are unchanged from v1.0.

---

## 13. UI Design System (v2.0)

### 13.1 Color Tokens

```css
/* Base surfaces */
--color-base:        #0A0D12   /* near-black page background */
--color-surface-1:   #111318   /* primary card surface */
--color-surface-2:   #181C23   /* elevated card / modal */
--color-surface-3:   #1E232C   /* hover state / input bg */
--color-border:      #252B36   /* subtle border */
--color-border-soft: #1A1F28   /* inner dividers */

/* Text */
--color-text-primary:  #F0F4FA  /* headings, main content */
--color-text-secondary:#9BA3AF  /* labels, metadata */
--color-text-muted:    #5C6370  /* placeholders, disabled */

/* Green primary (billiard felt) */
--color-green-900:   #0A3D26
--color-green-800:   #0F5C38
--color-green-700:   #0F7B4F   /* primary action bg */
--color-green-600:   #12924F
--color-green-500:   #16A06A   /* hover state */
--color-green-400:   #22C77E   /* active/focus ring */
--color-green-300:   #4DD9A0   /* success text */

/* Gold accent (premium) */
--color-gold-600:    #A07C1A
--color-gold-500:    #C49A22
--color-gold-400:    #D4AF37   /* primary gold */
--color-gold-300:    #E8CE6A   /* gold text on dark */

/* Status */
--color-warning-bg:  #2A1D00
--color-warning-border: #92400E
--color-warning-text:   #FCD34D
--color-danger-bg:   #200A0A
--color-danger-border:  #991B1B
--color-danger-text:    #FCA5A5
--color-info-bg:     #0A1626
--color-info-border:    #1E3A5F
--color-info-text:      #93C5FD
```

### 13.2 Typography

```
Font stack:
  Display headings: Playfair Display (serif), fallback Georgia
  UI text: Inter (sans-serif), fallback system-ui
  Monospace / timers / money: Inter with font-variant-numeric: tabular-nums

Scale (8px base):
  xs:   11px / 1.4
  sm:   13px / 1.5
  base: 15px / 1.6
  lg:   17px / 1.5
  xl:   20px / 1.4
  2xl:  24px / 1.3
  3xl:  30px / 1.2
  4xl:  36px / 1.1
  display: clamp(3rem, 10vw, 8rem) / 1.0  (table display screen)
```

### 13.3 Spacing & Layout

- Base unit: 8px
- Max content width: 1440px with 24px gutters (mobile), 48px (desktop)
- Border radius: 8px (small), 12px (card), 16px (modal), 24px (large card)
- Shadow levels:
  - `shadow-sm`: `0 1px 3px rgba(0,0,0,0.4)`
  - `shadow-md`: `0 4px 12px rgba(0,0,0,0.5)`
  - `shadow-lg`: `0 8px 32px rgba(0,0,0,0.6)`
  - `shadow-glow-green`: `0 0 20px rgba(15,123,79,0.3)`
  - `shadow-glow-gold`: `0 0 20px rgba(212,175,55,0.2)`

### 13.4 Component Library

#### Button variants
```
primary:    bg-green-700 → green-500 hover, white text, shadow-glow-green on hover
secondary:  bg-surface-2 border border-border → border-green-700 hover, text-primary
danger:     bg-danger-bg border danger-border → danger-bg/60 hover, danger-text
ghost:      transparent → surface-3 hover, text-secondary
gold:       bg-gold-600 → gold-500 hover, white text (membership / premium actions)

Sizes: sm (32px min-h), md (44px), lg (52px), xl (64px — table display)
All buttons: rounded-xl, 150ms transition, focus:ring-2 focus:ring-green-400
```

#### Input / PasswordInput
```
Base: bg-surface-3 border border-border rounded-xl px-4 py-3
Focus: border-green-600 ring-1 ring-green-600/30
Error: border-danger-border ring-1 ring-danger-border/30
Label: text-sm text-secondary mb-1.5

PasswordInput adds:
- Eye/EyeOff toggle button (lucide-react icons) inside the input on the right
- aria-label "Show password" / "Hide password" toggles
- Auto-hides after 10 s via useEffect timeout
- autocomplete="new-password" and data-1p-ignore for credit password field
- Never logs or emits the plaintext value
```

#### StatusBadge
```
Pill shape: rounded-full px-3 py-1 text-xs font-semibold uppercase tracking-wide

FREE:        surface-2 text-muted
RUNNING:     green-900/80 text-green-300 border border-green-800
WARNING:     warning-bg text-warning-text border border-warning-border
TIME_OVER:   danger-bg text-danger-text border border-danger-border animate-pulse
PAUSED:      info-bg text-info-text border border-info-border
RESERVED:    purple-950/60 text-purple-300 border border-purple-800
MAINTENANCE: surface-1 text-muted border border-border
```

#### Card
```
Base: bg-surface-1 border border-border rounded-2xl shadow-md
Hover (interactive): border-green-800/60 shadow-glow-green/20 transition-all 150ms
Active section card: ring-1 ring-green-700
```

#### Skeleton loader
```
bg-surface-2 animate-pulse rounded-xl
Used in every component before data loads
```

#### Empty state
```
Centered icon (lucide, 48px, text-muted/40) + heading (text-secondary) + subtext (text-muted)
Example: Clock icon + "No sessions today" + "Sessions will appear here once started"
```

#### CircularProgress (table card)
```
SVG circle, stroke-dasharray based on percentage used
Colors: green (< 75%), amber (75-90%), red (> 90% or TIME_OVER)
Size: 56px with elapsed % text in center
```

#### KPICard
```
Surface-1 card, gold or green left border accent (3px)
Label (text-muted xs), Value (2xl tabular-nums text-primary), 
Trend arrow (↑ green-400 / ↓ danger-text) + % change
Sparkline (12-point SVG path, no axes)
```

### 13.5 Admin Dashboard Layout

```
┌─────────────────────────────────────────────────────────────────┐
│  TopBar: Logo | Search | Date range | Live clock | Bell | Avatar │
├──────────┬──────────────────────────────────────────────────────┤
│          │  Row 1: KPI Cards (6)                                 │
│ Sidebar  │  Revenue · Active tables · Outstanding credit         │
│ (200px,  │  Bookings today · Time Over unpaid · Credit today     │
│  collapse│                                                       │
│  on <768)│  Row 2: Live Tables Grid (4 cards, 2×2 → 1×4 on wide)│
│          │  Each card: status badge, circular progress,          │
│  Nav     │  elapsed+remaining, customer name, game type,         │
│  items:  │  current bill, quick actions                          │
│  •Dash   │                                                       │
│  •Tables │  Row 3: Revenue chart (line/bar toggle, 7/30d)        │
│  •Credit │          + Table utilisation heatmap                  │
│  •Staff  │                                                       │
│  •Settings│ Row 4: Activity feed | Top customers | Upcoming bkgs │
│          │                                                       │
│          │  Alerts panel (top of main, dismissable, severity      │
│          │  colours, human-readable text, no raw enums/IDs)       │
└──────────┴──────────────────────────────────────────────────────┘
```

### 13.6 Alert Messages (human-readable)

Raw enum → display text mapping:
```
TIME_OVER_UNPAID      → "Table {N} – time over, unpaid for {X} min ({staff}, {time})"
WRONG_CREDIT_PASSWORD → "Credit password locked for {staff} after 3 wrong attempts"
CREDIT_NEAR_LIMIT     → "{customer} credit balance ₹{amount} — {pct}% of limit"
MANUAL_BILL_EDIT      → "Bill manually edited on {table} by {staff}"
VOIDED_SESSION        → "Session on {table} voided by {staff}: {reason}"
```
Never show raw IDs, enum codes like `TIME_OVER_UNPAID`, or cuid strings in any user-facing text.

### 13.7 Timer Display Fix

The `formatDuration` bug: when `status === "TIME_OVER"`, the display must show **overrun** (`+MM:SS`), not elapsed.

```typescript
// Corrected display logic (not the computeTimerState function itself):
function formatTimerDisplay(state: SessionTimerState): { label: string; value: string; color: string } {
  if (state.status === "TIME_OVER") {
    return { label: "Over by", value: "+" + formatDuration(state.overrunMs), color: "text-danger" }
  }
  if (state.status === "WARNING") {
    return { label: "Remaining", value: formatDuration(state.remainingMs), color: "text-warning" }
  }
  if (state.status === "PAUSED") {
    return { label: "Elapsed", value: formatDuration(state.elapsedMs), color: "text-info" }
  }
  return { label: "Elapsed", value: formatDuration(state.elapsedMs), color: "text-green-400" }
}
```

### 13.8 Membership Card Styles

```
NONE:    surface-1 border, grey text — "No membership"
STARTER: silver gradient (surface-2 → border #A0A0A0), silver text
BASIC:   steel-blue gradient (surface-2 → border #4A90D9), blue text
PREMIUM: gold gradient (surface-2 → border gold-500), gold text, crown icon
```

### 13.9 Responsive Breakpoints

```
390px  (mobile):  single column, full-width cards, bottom nav (staff/customer)
768px  (tablet):  2 columns, sidebar collapses to icons only
1024px (laptop):  full sidebar + 2–3 column content
1440px (desktop): full sidebar + 4-column table grid + charts side by side
```

### 13.10 Accessibility Targets

- WCAG AA contrast for all text (4.5:1 body, 3:1 large)
- Focus rings visible on all interactive elements (`focus-visible:ring-2 ring-green-400`)
- All icons paired with aria-label or sr-only text
- Table cells have `scope` attributes
- Lighthouse accessibility ≥ 90

---

## 14. Felt Theme and Layout (v3.1)

### 14.1 Global Background Layers (bottom → top)

```
1. Base gradient:   linear-gradient(180deg, #0B3B2C 0%, #061C14 100%)  — fixed
2. Felt noise:      SVG feTurbulence inline data-URI, opacity 0.07, fixed (no animated grain)
3. Lamp glow:       radial-gradient top-centre, rgba(255,240,190,0.16) 70% → transparent
4. Table markings:  SVG watermark (baulk line, D-arc, spot dots), 5% opacity, fixed
5. Vignette:        radial-gradient transparent → rgba(0,0,0,0.65) edges
6. Wood rail:       CSS border 10px desktop / 4px mobile, mahogany linear-gradient (#4A2A17, #2B160B)
                    with 1px brass #B08D3C hairline, 6px dark green cushion strip inset
7. Pocket corners:  24px near-black circles with inset shadow at 4 viewport corners (hidden < 768px)
```

All layers use `position:fixed` so they stay behind scrolling content.
`prefers-reduced-motion`: disables all animations/transitions cleanly while preserving static felt texture.
All pages use `background: transparent` so the global felt background shows through on every screen (admin, reception, display, customer portal, login, staff switch).
WCAG AA contrast preserved: `--color-text-primary: #F0F4FA`, `--color-text-secondary: #B8C7BC`, `--color-text-muted: #94A89B`.

### 14.2 Surface Tokens (v3)

```
Glass card:   background rgba(6,22,16,0.72), backdrop-filter blur(14px)
              border 1px solid rgba(212,175,55,0.16)
              box-shadow inset 0 1px 0 rgba(212,175,55,0.12), 0 12px 32px rgba(0,0,0,0.45)
              border-radius 18px

Sidebar/bar:  background rgba(4,14,10,0.85), backdrop-filter blur(20px)
              border-bottom 1px solid rgba(212,175,55,0.18)

Input:        background rgba(0,0,0,0.35)
              border 1px solid rgba(212,175,55,0.16)
              focus: ring 2px rgba(212,175,55,0.5)

Buttons:      primary = green gradient (#0F7B4F → #16A06A) with subtle top highlight
              gold = brass/gold gradient (#B08D3C → #D4AF37) for premium actions
              danger = red danger surface & border

Table cards:  SVG mini snooker-table header (green cloth, mahogany rails, 6 pockets,
              baulk/D markings, coloured snooker balls) with status-coloured glow.
```

### 14.3 PageContainer

One shared component wraps all page main content:
```
max-w-[1360px] mx-auto w-full px-4 md:px-6 py-8
```
Every admin page, reception page, and customer portal uses this.
Header inner bars in reception and customer portal also align to `max-w-[1360px] mx-auto w-full px-4 md:px-6`.

### 14.4 Revenue Chart Requirements

- Use `recharts` with `ResponsiveContainer` height 320px inside `overflow-hidden min-w-0` card
- `AreaChart` with gradient fill (`#16A06A` → transparent)
- `XAxis`: `tickMargin={14}`, `axisLine={false}`, `tickLine={false}`, `height={36}` (with `minTickGap` for 30d so labels never overlap)
- `YAxis`: `width={56}`, Indian number formatting (`₹1,20,000`), 4 gridlines
- `Tooltip`: date, revenue, and session count
- Toggle 7d / 30d
- Seed 45 days with non-zero revenue: weekends higher (`1.25×`), evenings peak; `Payment.createdAt` backdated to session `end`

### 14.5 Progress Ring Fix

`pct = elapsed / bookedMs × 100`, clamped 0–100.
`TIMER_TICK` SSE payload includes `bookedMs` so live ticks never fall back to `1` or `100%`.
For PER_HOUR with no booked duration (`bookedMs <= 0`): use elapsed against current 60-minute billed window (`(elapsedMs % 3_600_000) / 3_600_000 * 100`).
Colour thresholds: green < 80%, amber 80–100%, red when TIME_OVER.
Unit tests added to `tests/unit/ring.test.ts` and `tests/unit/timer.test.ts`.

### 14.6 Activity Log Detail Column

`humaniseAuditDetail(action, after, before, meta)` formats every row:
```
SESSION_START         → "Table {N}, {game}, {mode}"
SESSION_END           → "Table {N}, {game}"
SESSION_PAUSE/RESUME  → "Table {N} paused/resumed"
SESSION_EXTEND        → "Table {N} +{addedMinutes} min"
SESSION_VOID          → "Table {N} voided: {reason}"
PAYMENT_TAKEN         → "₹{amount} via {method}"
CREDIT_ISSUED         → "Credit ₹{amount} to {customer}"
CREDIT_REPAYMENT      → "Repayment ₹{amount} from {customer}"
WRONG_CREDIT_PASSWORD → "Wrong credit password (attempt {n}/3)"
CREDIT_LOCKED         → "Credit locked for 15 min"
BOOKING_CREATED       → "Table {N}, {date/slot}"
BOOKING_CANCELLED     → "Booking cancelled ({refund})"
RATE_CHANGED          → "Rates updated"
MEMBERSHIP_ASSIGNED   → "{tier} assigned to {customer}"
LOGIN / LOGOUT        → "Signed in / Signed out on Reception PC"
LOGIN_FAILED          → "Failed sign-in ({email})"
```
IP `::1` and `127.0.0.1` → `"Reception PC"`. Exact timestamp on hover, full date on second line.
Filters: staff picker, action type, date range (`from`/`to`), and text search (`q`). Sticky table header + pagination.

### 14.7 Credit Ledger Enhancements

- Customer filter, staff filter, type filter (All / Credit / Repayment), date range (`from`/`to`)
- Running balance column and `"Remaining limit"` progress bar per customer (using active `RateConfig.creditLimitPaise`)
- Balance ≥ 90% of limit: gold-red badge `Near limit`
- Distinct timestamps spread across the 45-day seed window

### 14.8 Settings Tabs

Tabs: Rates · Timing · Credit & Booking · Memberships · Staff · Tables
Each tab is a `<section>` within `<SettingsView>`.
- ₹ prefix on currency inputs; unit suffix (`min`, `%`, `hr`) on others
- Live preview card showing effective Singles/Doubles Standard vs Happy Hour rate & sample 1-frame/1-hour calculation
- Sticky bottom Save bar: unsaved-changes indicator, `Save changes` button, `Reset to defaults` button, and toast feedback
- Wired to `/api/admin/rates`, `/api/memberships/config`, `/api/admin/staff`, `/api/tables/[id]/status`

### 14.9 Sidebar Navigation & Dashboard Order

Sidebar items (with working pages under `/admin/**`):
```
Dashboard (/admin) · Tables (/admin/tables) · Customers (/admin/customers) ·
Bookings (/admin/bookings) · Credit Ledger (/admin/credit-ledger) ·
Memberships (/admin/memberships) · Staff (/admin/staff) ·
Activity (/admin/activity) · Settings (/admin/settings) · Reception (/reception)
```
Collapse button 32px with clean tooltips when collapsed; no overlap with floating badges.

Dashboard vertical order:
1. Greeting + quick summary
2. 6 KPI cards (count-up animation, sparkline)
3. Alerts panel
4. Live Tables grid (with SVG mini snooker-table header)
5. Revenue chart (7d/30d) + Table utilisation heatmap (hours × tables)
6. Bottom row: Recent activity feed · Outstanding dues · Upcoming bookings
7. Quick access cards

### 14.10 Reception Card & Header Fixes

- Greeting shows logged-in staff name (`staffName`), not "Admin"
- Labelled `Switch staff` button and `Logout` button in `.glass-dark` top bar
- Equal-height table cards (`h-full flex flex-col justify-between`), SVG mini snooker-table header, single large timer + small label (no duplicate remaining text)
- Consistent 2-column button grid (primary full-width `col-span-2`, secondary icon buttons with tooltips)
- Table 4 (`RESERVED`) shows reserved customer name, slot time, and `Check-in` button (`POST /api/bookings/[id]/run`)

### 14.11 Seed Data v3 (Idempotent `npm run seed`)

45-day window, idempotent `npm run seed` (and `npm run db:seed`):
- 30 customers (6 none, 8 starter, 8 basic, 8 premium)
- 4 staff (`staff1`–`staff4`) with audit entries across 45 days + 1 credit lockout sequence (`WRONG_CREDIT_PASSWORD` + `CREDIT_LOCKED` + `Alert`)
- 15 bookings (5 today including Table 4 reserved slot, 5 this week, 5 past)
- 12 credit entries across 10+ distinct dates/times over 45 days (including Bob at ₹1,800 and George at ₹1,900 ≥ 90% near limit)
- Revenue seeded every day for all 45 days, non-zero (weekends higher, evenings peak)
- Table states: 1=TIME_OVER, 2=WARNING, 3=RUNNING, 4=RESERVED
