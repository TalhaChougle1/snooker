# The Ace Lounge — Requirements

**Version:** 1.0  
**Date:** 2026-12-11  
**Session type:** Spec

---

## Overview

The Ace Lounge is a snooker lounge management system covering table timing, billing, bookings, memberships, staff credit control, and owner oversight. It is delivered as a client demo: runs locally with one command, includes realistic seed data, and demonstrates all core flows end-to-end.

---

## User Stories and Acceptance Criteria

Acceptance criteria use the EARS (Easy Approach to Requirements Syntax) patterns:
- **Ubiquitous:** "The system shall…"
- **Event-driven:** "WHEN [event] THE SYSTEM SHALL…"
- **State-driven:** "WHILE [state] THE SYSTEM SHALL…"
- **Optional feature:** "WHERE [feature] THE SYSTEM SHALL…"
- **Unwanted behaviour:** "IF [condition] THE SYSTEM SHALL NOT…"

---

### Epic 1 — Authentication and Roles

#### REQ-1.1 Login
As any user (staff, admin, or customer), I want to log in with an email and password so that I can access my authorised features.

**Acceptance Criteria:**
- WHEN a user submits valid credentials, THE SYSTEM SHALL start a server-side session and set an HttpOnly, Secure, SameSite=Strict cookie, then redirect to the appropriate dashboard.
- WHEN a user submits invalid credentials, THE SYSTEM SHALL return a generic "Invalid credentials" message and log a failed-login audit event (timestamp, IP, device).
- WHEN login is attempted more than 5 times from the same IP within 15 minutes, THE SYSTEM SHALL return 429 and refuse further attempts until the window resets.
- THE SYSTEM SHALL NOT expose which field (email or password) was incorrect.
- THE SYSTEM SHALL NOT store session tokens in localStorage or sessionStorage.

#### REQ-1.2 Idle Auto-Logout
As a staff member or admin, I want my session to expire after inactivity so that an unattended terminal is not left open.

**Acceptance Criteria:**
- WHILE a staff or admin session has had no activity for 30 consecutive minutes, THE SYSTEM SHALL invalidate the server-side session and redirect the user to the login screen.
- WHEN the session expires, THE SYSTEM SHALL log a logout audit event with reason "idle timeout".
- Customer sessions expire after 24 hours of inactivity.

#### REQ-1.3 Role Enforcement
As the system, every API route and SSE stream must enforce roles so that no user can access data or actions outside their role.

**Acceptance Criteria:**
- WHEN a request arrives at any API route, THE SYSTEM SHALL verify the session and role before executing any business logic.
- IF a user's role does not permit the requested action, THE SYSTEM SHALL return 403 Forbidden with no business data in the response body.
- WHEN a staff member submits a request with a staff ID that is not their own, THE SYSTEM SHALL return 403.
- THE SYSTEM SHALL enforce all roles on the server. UI-only hiding is not sufficient.

#### REQ-1.4 Fast Staff Switch
As a reception staff member, I want to quickly switch the active staff account on the shared reception terminal so that the correct person's actions are attributed without a full logout/login cycle.

**Acceptance Criteria:**
- THE SYSTEM SHALL provide a "Switch Staff" screen accessible from the reception header.
- WHEN a staff member switches, THE SYSTEM SHALL require their password before activating their session.
- WHEN the switch succeeds, THE SYSTEM SHALL log the previous logout and new login as audit events.

---

### Epic 2 — Tables and Status Management

#### REQ-2.1 Table Grid
As a reception staff member, I want to see all tables and their current status at a glance so that I can manage the floor efficiently.

**Acceptance Criteria:**
- THE SYSTEM SHALL display all 4 seeded tables on a mobile-first grid with one-tap access to start, pause, or stop a session.
- THE SYSTEM SHALL show each table's status: Free, Reserved, Running, Warning, Time Over, Paused, or Maintenance.
- WHILE a table status changes, THE SYSTEM SHALL update all connected clients via SSE within 2 seconds without a page refresh.
- THE SYSTEM SHALL show the elapsed time and remaining time on Running and Warning tables.

#### REQ-2.2 Table Status Transitions
As a reception staff member, I want table statuses to transition correctly so that the floor state is always accurate.

**Acceptance Criteria:**
- THE SYSTEM SHALL allow the following transitions: Free → Running, Free → Reserved; Running → Paused, Running → Warning, Running → Time Over; Paused → Running; Reserved → Running; Time Over → Free (after payment/extension); any → Maintenance (admin only).
- WHEN a staff member starts a session, THE SYSTEM SHALL record start timestamp, staff ID, billing mode, game type, and customer (if known).
- THE SYSTEM SHALL NOT allow a session to be started on a table in Maintenance status.

#### REQ-2.3 Table Display Screen
As a customer sitting at a table, I want a dedicated full-screen display near my table so that I know my remaining time without asking staff.

**Acceptance Criteria:**
- THE SYSTEM SHALL provide a public route `/display/[tableId]` accessible without login.
- THE SYSTEM SHALL show the table number, current status, elapsed time, remaining time, and billing rate on this screen.
- WHEN the session reaches Time Over, THE SYSTEM SHALL display a full-screen message: "Your turn is over. Please pay or inform the reception to continue." and play an audible alert sound.
- THE SYSTEM SHALL update this display via SSE so a page refresh does not reset the shown state.
- THE SYSTEM SHALL NOT expose other tables' data or any staff or customer PII on this screen.

---

### Epic 3 — Timer

#### REQ-3.1 Server-Owned Timer
As the system, the server must own all timing so that a client refresh, closed tab, or server restart does not reset a session timer.

**Acceptance Criteria:**
- THE SYSTEM SHALL store session start, pause, end, and extension timestamps in the database.
- WHEN a client reconnects after a disconnect, THE SYSTEM SHALL calculate elapsed and remaining time from the stored timestamps.
- THE SYSTEM SHALL NOT rely on client-side state to determine session duration.

#### REQ-3.2 Warning and Expiry
As a reception staff member, I want an advance warning before a session expires so that I can prepare the customer.

**Acceptance Criteria:**
- WHEN a session has 5 minutes of booked time remaining, THE SYSTEM SHALL transition the table to Warning status and emit an SSE event.
- WHEN a session's booked time reaches zero, THE SYSTEM SHALL transition the table to Time Over status.
- WHEN Time Over status is reached, THE SYSTEM SHALL emit an SSE event that triggers the display screen's full-screen overlay and sound.
- THE SYSTEM SHALL record the exact timestamp at which Time Over was reached.

#### REQ-3.3 Grace Period and Device Simulator
As a customer, I want the table light to signal when my time is up so that I am clearly notified.

**Acceptance Criteria:**
- WHEN a session reaches Time Over, THE SYSTEM SHALL instruct the TableDevice to blink the table light.
- WHEN the grace period (default 2 minutes, configurable) elapses after Time Over without payment or extension, THE SYSTEM SHALL instruct the TableDevice to switch the light off.
- WHERE the TableDevice is the simulator, THE SYSTEM SHALL show the blink/off state visually on the table card.

#### REQ-3.4 Resume After Expiry
As a reception staff member, I want to resume an expired session so that play continues after the customer pays or is granted an extension.

**Acceptance Criteria:**
- WHEN a successful payment is recorded for a Time Over session, THE SYSTEM SHALL allow staff to resume the session by extending the booked duration.
- WHEN a staff member approves an extension on credit, THE SYSTEM SHALL require the credit password and check the credit limit before resuming.
- THE SYSTEM SHALL record all time played after the original expiry and display it to the Super Admin.

#### REQ-3.5 Demo Mode
As a tester or demo presenter, I want time to run faster so that I can demonstrate the full session lifecycle in seconds.

**Acceptance Criteria:**
- WHERE the `DEMO_MODE=true` environment variable is set, THE SYSTEM SHALL multiply the timer speed so that 1 real second equals 1 simulated minute.
- THE SYSTEM SHALL display a visible "DEMO MODE" banner when this mode is active.

---

### Epic 4 — Billing

#### REQ-4.1 Billing Modes
As a reception staff member, I want to choose how a session is billed so that the correct rate is applied for each customer.

**Acceptance Criteria:**
- THE SYSTEM SHALL support three billing modes: per frame, per minute, and per hour.
- THE SYSTEM SHALL support two game types: Singles and Doubles, each with separate configurable rates.
- WHEN a session is started, THE SYSTEM SHALL require selection of billing mode and game type.
- THE SYSTEM SHALL use a normal frame duration of 35 minutes (configurable by Super Admin).

#### REQ-4.2 Happy Hours
As a customer, I want discounted rates during happy hours so that I am billed less for off-peak sessions.

**Acceptance Criteria:**
- THE SYSTEM SHALL define happy hours as 10:00 to 16:00 Asia/Kolkata time (start and end times configurable by Super Admin).
- THE SYSTEM SHALL apply happy-hour rates to any portion of a session that falls within the happy-hour window.
- WHEN a per-minute or per-hour session crosses the happy-hour boundary, THE SYSTEM SHALL calculate each portion at its own rate and sum them.
- WHEN a per-frame session starts, THE SYSTEM SHALL apply the rate that was active at frame start time and not change it mid-frame.
- THE SYSTEM SHALL NOT apply happy-hour and member discount simultaneously; apply whichever gives the lower total.

#### REQ-4.3 Bill Itemisation
As a customer, I want an itemised bill so that I can verify what I am being charged for.

**Acceptance Criteria:**
- THE SYSTEM SHALL produce a bill with line items for: each billing period (happy hour vs. standard), any extension, applicable discounts, and the final total.
- THE SYSTEM SHALL show all amounts in INR with two decimal places.
- THE SYSTEM SHALL record the bill in the database before collecting payment.

#### REQ-4.4 Bill Split
As a group of players, I want to split the bill by a custom ratio so that each player pays their fair share.

**Acceptance Criteria:**
- THE SYSTEM SHALL allow staff to split a bill among two players by a configurable ratio (e.g. 50:50, 70:30, 100:0).
- THE SYSTEM SHALL validate that the sum of all share amounts equals the total bill amount exactly (integer paise, no rounding gap).
- IF the shares do not sum to the total, THE SYSTEM SHALL return a validation error and not save the split.
- THE SYSTEM SHALL show each player's share on the bill printout.

#### REQ-4.5 Rate Management
As a Super Admin, I want to edit all rates so that I can adjust pricing without changing code.

**Acceptance Criteria:**
- THE SYSTEM SHALL allow Super Admin to configure: per-frame rate (singles/doubles, standard/happy hour), per-minute rate, per-hour rate, frame duration, happy-hour start/end time, and grace period.
- WHEN a rate changes, THE SYSTEM SHALL log a rate-change audit event with before and after values, timestamp, and admin identity.
- THE SYSTEM SHALL NOT allow reception staff to change rates.
- Changes take effect for sessions started after the change; in-progress sessions are billed at the rate locked at session start.

---

### Epic 5 — Credit (Khata)

#### REQ-5.1 Credit Limit
As a reception staff member, I want to give credit to a customer within their limit so that they can continue playing now and settle later.

**Acceptance Criteria:**
- THE SYSTEM SHALL enforce a maximum outstanding credit balance of ₹2,000 per customer (configurable by Super Admin).
- WHEN a credit request would cause a customer's outstanding balance to exceed the limit, THE SYSTEM SHALL block the request and return an error.
- THE SYSTEM SHALL check the limit and write the credit entry in a single database transaction to prevent concurrent requests from exceeding the limit.

#### REQ-5.2 Credit Password
As a reception staff member, I want to authenticate with a separate credit password every time I give credit so that credit cannot be issued by an unauthorised person who is at the terminal.

**Acceptance Criteria:**
- WHEN a staff member attempts to issue credit, THE SYSTEM SHALL prompt for their credit password before proceeding.
- THE SYSTEM SHALL verify the entered password against the hash stored for the authenticated staff member. A mismatch must fail even if the correct password for a different staff member is entered.
- THE SYSTEM SHALL store only the hash of the credit password. The plaintext must never be stored or logged.
- WHEN a staff member enters the wrong credit password 3 times, THE SYSTEM SHALL lock that staff member's credit actions for 15 minutes and immediately alert the Super Admin.

#### REQ-5.3 Credit Entry
As a Super Admin, I want every credit transaction recorded completely so that I have a full audit trail.

**Acceptance Criteria:**
- THE SYSTEM SHALL record every credit entry with: customer, customer phone, amount (paise), reason, session ID, issuing staff ID, and timestamp.
- THE SYSTEM SHALL record every repayment (full or partial) the same way, linked to the original entries it reduces.
- THE SYSTEM SHALL show the customer's total outstanding balance and remaining limit to any staff member without revealing which other staff issued previous credit.
- THE SYSTEM SHALL show Super Admin the full ledger: who gave credit, to whom, how much, when, and repayment status.

#### REQ-5.4 Customer Credit Indicators
As a reception staff member, I want customers with outstanding dues to be visually flagged so that I do not accidentally give them a table without noting their balance.

**Acceptance Criteria:**
- THE SYSTEM SHALL display a visible badge on any customer who has an outstanding credit balance greater than zero.
- THE SYSTEM SHALL show the outstanding amount and remaining limit on the customer detail view.

---

### Epic 6 — Bookings

#### REQ-6.1 Customer Booking
As a customer, I want to book a table in advance so that I am guaranteed a slot when I arrive.

**Acceptance Criteria:**
- THE SYSTEM SHALL allow customers to select a date, table, and time slot, then pay the required advance.
- THE SYSTEM SHALL enforce the booking window for the customer's membership tier (1 day for non-members, up to 14 days for Premium).
- THE SYSTEM SHALL enforce payment of the advance percentage matching the customer's tier (50% for non-members, 0% for Premium).
- IF a requested slot is already booked or occupied, THE SYSTEM SHALL reject the booking with a "slot unavailable" error. This check must occur within a database transaction to prevent double booking.

#### REQ-6.2 Staff Booking
As a reception staff member, I want to create walk-in and phone bookings on behalf of customers so that I can manage bookings from the counter.

**Acceptance Criteria:**
- THE SYSTEM SHALL allow staff to create a booking for any customer, selecting date, table, time, and billing mode.
- THE SYSTEM SHALL log the booking as a staff action in the audit log.
- THE SYSTEM SHALL enforce the same slot-availability check as customer self-booking.

#### REQ-6.3 Cancellation Policy
As a customer or staff member, I want cancellations to follow a clear refund policy so that all parties know what to expect.

**Acceptance Criteria:**
- WHEN a booking is cancelled more than 1 hour before the slot start time, THE SYSTEM SHALL initiate a full refund of the advance.
- WHEN a booking is cancelled within 1 hour of the slot start time, THE SYSTEM SHALL deduct 50% of the advance and refund the remainder.
- WHEN a booked customer does not arrive within 15 minutes of the slot start time, THE SYSTEM SHALL mark the booking as a no-show, forfeit the advance, and release the slot.
- THE SYSTEM SHALL record every cancellation and refund as audit log entries.

#### REQ-6.4 Peak Slot Priority
As a Premium or Basic member, I want priority access to peak time slots so that I can book popular hours more easily.

**Acceptance Criteria:**
- THE SYSTEM SHALL mark peak hours as configurable by Super Admin.
- WHEN multiple customers attempt to book the same peak slot simultaneously, THE SYSTEM SHALL give priority to the higher membership tier.
- THE SYSTEM SHALL show a "Priority booking" indicator to Premium members on eligible slots.

---

### Epic 7 — Memberships

#### REQ-7.1 Membership Tiers
As a customer, I want to subscribe to a membership tier so that I receive discounts, free play, and booking benefits.

**Acceptance Criteria:**
- THE SYSTEM SHALL support four tiers: Non-member, Starter (₹499/month), Basic (₹999/month), Premium (₹1,999/month).
- THE SYSTEM SHALL apply the following per-tier benefits as defaults (all configurable by Super Admin):

| Feature | Non-member | Starter | Basic | Premium |
|---------|-----------|---------|-------|---------|
| Table discount | 0% | 5% | 10% | 20% |
| Advance booking window | 1 day | 3 days | 7 days | 14 days |
| Priority on peak slots | No | No | Yes | Yes (highest) |
| Free play per month | 0 | 0 | 1 hr | 3 hr |
| Guest passes per month | 0 | 0 | 1 | 3 |
| Booking advance required | 50% | 50% | 25% | 0% |
| Free late cancellations/month | 0 | 0 | 1 | 2 |
| Loyalty points multiplier | 0× | 1× | 1.5× | 2× |

- THE SYSTEM SHALL NOT apply happy-hour and member discount at the same time; apply the better of the two.
- THE SYSTEM SHALL show each customer their current membership tier, expiry date, remaining free play hours, and remaining guest passes.
- WHEN a membership expires, THE SYSTEM SHALL treat the customer as a non-member for all billing and booking purposes.

#### REQ-7.2 Discount Override
As a Super Admin, I want to mark specific customers or sessions as "without discount" so that I can handle exceptions.

**Acceptance Criteria:**
- THE SYSTEM SHALL allow Super Admin to flag a customer as "no discount" at the account level, overriding their membership discount.
- THE SYSTEM SHALL allow Super Admin to flag an individual session as "no discount" at session creation or during a session.
- THE SYSTEM SHALL record discount overrides as audit log entries.

---

### Epic 8 — Super Admin Dashboard

#### REQ-8.1 Live Table Overview
As a Super Admin, I want to see all tables live so that I have instant oversight of the floor.

**Acceptance Criteria:**
- THE SYSTEM SHALL show a live grid of all tables with status, elapsed time, customer name, and billing mode via SSE.
- THE SYSTEM SHALL highlight tables in Warning or Time Over status.

#### REQ-8.2 Revenue Reports
As a Super Admin, I want revenue reports broken down by multiple dimensions so that I can understand business performance.

**Acceptance Criteria:**
- THE SYSTEM SHALL provide revenue totals filterable by: date range, individual table, billing mode (per frame/minute/hour), and payment method.
- THE SYSTEM SHALL display the data as a table and a chart.
- THE SYSTEM SHALL allow export of any report to CSV.

#### REQ-8.3 Credit Ledger
As a Super Admin, I want a complete credit ledger so that I can audit all credit transactions.

**Acceptance Criteria:**
- THE SYSTEM SHALL show every credit entry and repayment with: date, customer, amount, reason, issuing staff, and running balance.
- THE SYSTEM SHALL show which customers have outstanding balances and by how much.
- THE SYSTEM SHALL allow export of the ledger to CSV.

#### REQ-8.4 Staff Activity Timeline
As a Super Admin, I want a detailed timeline of all staff actions so that I can investigate incidents or disputes.

**Acceptance Criteria:**
- THE SYSTEM SHALL log every action with: timestamp, staff ID, action type, device/IP, and before/after values for editable fields.
- Actions to log: login, logout, failed login, session start/pause/extend/end, payment taken, credit issued, repayment recorded, wrong credit password, discount applied, booking created/cancelled, refund processed, rate changed, void/reversal.
- THE SYSTEM SHALL allow Super Admin to filter the timeline by staff member, action type, and date range.
- THE SYSTEM SHALL allow export of filtered results to CSV.

#### REQ-8.5 Alerts
As a Super Admin, I want automated alerts for unusual events so that I can act quickly.

**Acceptance Criteria:**
- THE SYSTEM SHALL generate an alert for: a table that is Time Over but has not been paid after 10 minutes, 3 or more wrong credit password attempts by any staff member, a customer's credit balance exceeding 90% of their limit, any manual bill edit, any voided session.
- THE SYSTEM SHALL display active alerts prominently on the admin dashboard.
- WHEN an alert is acknowledged, THE SYSTEM SHALL log the acknowledgment with the admin's identity and timestamp.

#### REQ-8.6 Admin-Only Actions
As a Super Admin, I want certain sensitive actions to be restricted to my role so that staff cannot abuse them.

**Acceptance Criteria:**
- THE SYSTEM SHALL restrict the following to Super Admin only: revenue reports, rate configuration, membership tier configuration, staff account management, credit limit configuration, password resets for staff, manual discounts, refunds, void/reversal of sessions.
- IF a staff member attempts any of these actions via API, THE SYSTEM SHALL return 403.

---

### Epic 9 — Staff Privacy

#### REQ-9.1 Activity Log Isolation
As a reception staff member, I want my activity log to be private so that other staff cannot see my actions.

**Acceptance Criteria:**
- THE SYSTEM SHALL return only the authenticated staff member's own activity log entries when queried from a staff account.
- WHEN a staff member queries the activity API with another staff ID, THE SYSTEM SHALL return 403.
- THE SYSTEM SHALL show each staff member only their own shift totals.

#### REQ-9.2 Shared Operational Data
As a reception staff member, I want to see shared operational state (table statuses, customer balances) without seeing colleagues' private data.

**Acceptance Criteria:**
- THE SYSTEM SHALL show table statuses, booking status, and customer outstanding balances to all staff.
- THE SYSTEM SHALL NOT include the names or IDs of other staff members in any response visible to a staff account.
- WHEN credit was issued by another staff member, THE SYSTEM SHALL show the amount and date but not the issuing staff name or ID.

---

### Epic 10 — Customer Portal

#### REQ-10.1 Customer Self-Service
As a customer, I want a portal where I can view my membership, history, and outstanding dues so that I can manage my account without calling the lounge.

**Acceptance Criteria:**
- THE SYSTEM SHALL provide a customer portal showing: current membership tier and expiry, session history with itemised bills, outstanding credit balance, booking history, and loyalty points.
- WHEN a customer has an outstanding balance, THE SYSTEM SHALL show it prominently on the portal home.
- THE SYSTEM SHALL NOT expose other customers' data to a customer account.

---

### Epic 11 — PWA and Display

#### REQ-11.1 Installable PWA
As a user on any device, I want to install The Ace Lounge as an app so that it works like a native app on the demo device.

**Acceptance Criteria:**
- THE SYSTEM SHALL include a valid `manifest.json` with app name, icons (192px and 512px), theme colour, and start URL.
- THE SYSTEM SHALL register a service worker that caches the shell for offline load.
- THE SYSTEM SHALL pass Chrome's PWA installability criteria on both Android and iOS.
- THE SYSTEM SHALL use large touch targets (minimum 48×48 px) throughout the UI for usability on tablets.

#### REQ-11.2 Design Language
As a user, I want the UI to look like a premium lounge experience so that the demo impresses the client.

**Acceptance Criteria:**
- THE SYSTEM SHALL use a dark lounge theme with green felt accent colour throughout.
- THE SYSTEM SHALL use typography and spacing that is readable from a distance on table display screens.
- THE SYSTEM SHALL present an original visual identity — not a generic UI kit appearance.

---

### Epic 12 — Seed Data and Demo Readiness

#### REQ-12.1 Seed Data
As a demo presenter, I want realistic seed data so that every feature can be demonstrated without manual setup.

**Acceptance Criteria:**
- THE SYSTEM SHALL seed: 4 tables in varied states (Free, Running, Reserved, Maintenance), 4 reception staff accounts, 1 Super Admin account, customers at each membership tier, sample bookings (future and past), sample sessions with bills, sample credit entries and repayments, revenue data across multiple days.
- THE SYSTEM SHALL document all seed credentials in `README.md`.

#### REQ-12.2 One-Command Setup
As a demo presenter, I want to set up and start the app with a single command so that the demo is never held up by setup problems.

**Acceptance Criteria:**
- THE SYSTEM SHALL support `npm install && npm run db:setup && npm run dev` as the complete setup and run sequence.
- `db:setup` SHALL run Prisma migrations and the seed script in sequence.
- THE SYSTEM SHALL start without errors on a fresh clone on macOS, Windows, and Linux.

---

### Epic 13 — Acceptance Tests

The following scenarios map directly to Section 13 of the brief and must each be covered by a Playwright test:

| ID | Scenario |
|----|----------|
| AT-1 | A 35-minute frame expires, the display shows "Turn Over", and refreshing the display page does not reset the state. Run in DEMO_MODE. |
| AT-2 | A customer owes ₹1,800. A ₹300 credit request is blocked. A ₹200 credit request is accepted. |
| AT-3 | Two parallel credit requests for the same customer cannot together exceed ₹2,000. |
| AT-4 | Entering the wrong credit password 3 times locks the staff member and generates a Super Admin alert. |
| AT-5 | Staff A cannot read Staff B's activity log via the UI or the API. |
| AT-6 | Cancelling a booking 30 minutes before the slot start time deducts 50% of the advance. |
| AT-7 | A session crossing the happy-hour boundary produces the correct split billing amounts. |
| AT-8 | A bill split's share amounts sum exactly to the total. |
