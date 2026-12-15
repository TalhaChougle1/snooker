---
inclusion: always
---

# Product Steering — The Ace Lounge

## Purpose
The Ace Lounge is a snooker lounge management system built as a client demo. It covers table timing, billing, booking, memberships, staff credit control, and owner oversight. The demo must run locally with one command and include realistic seed data.

## Core Goals
- Demonstrate a production-quality management experience to a potential client.
- Every feature must be fully operational end-to-end, not mocked in the UI.
- The system must remain runnable after every individual task is completed.

## Roles
| Role | Key Capabilities |
|------|-----------------|
| Super Admin | Full visibility and configuration of everything |
| Reception Staff (4 seeded) | Run tables, take payments, make bookings, give credit within limits, see only own activity |
| Customer | Book slots, pay advance, view own membership, history, and dues |

## Currency and Locale
- Currency: **INR (₹)**
- Timezone: **Asia/Kolkata**
- All money stored as **integer paise** (1 INR = 100 paise). Display as INR with two decimal places.

## Out of Scope (Demo)
Native apps, real payment processing, real hardware relay, food/kitchen orders, inventory management, GST filing, salary/payroll, multiple branches.

## Demo Mode
A `DEMO_MODE` environment variable compresses time so 1 minute = 1 second. This enables acceptance tests for 35-minute frame expiry without waiting.

## Seed Data Requirements
- 4 tables with varied current states
- 4 reception staff accounts with known credentials
- 1 Super Admin account
- Sample customers at each membership tier
- Sample bookings, sessions, credit entries, and payment history
- All rates, happy-hour windows, and membership values set to documented sample defaults

## README
The repo root must contain a `README.md` with:
- One-command setup and run instructions
- Demo login credentials for every role
- A table of seeded data highlights
