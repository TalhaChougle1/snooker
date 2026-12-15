---
inclusion: always
---

# Tech Stack Steering — The Ace Lounge

## Framework
- **Next.js 14+ (App Router)** with TypeScript strict mode
- **Tailwind CSS** for all styling — no CSS-in-JS libraries
- Installed as a **Progressive Web App (PWA)** — covers web, Android, and iOS for the demo

## Database
- **Prisma ORM** with **SQLite** for local development
- Schema must be **portable to PostgreSQL** — no SQLite-specific types or functions in migrations
- Store all monetary values as **INTEGER paise**, all timestamps as UTC in the database

## Real-Time
- **Server-Sent Events (SSE)** for live table status updates
- One `/api/events` stream endpoint, filtered by role on the server

## Validation
- **Zod** for all input validation — every API route input, every form submission
- Validate on the server; client-side validation is optional and cosmetic only

## Authentication & Security
- **HttpOnly, Secure, SameSite=Strict session cookies** — no JWT in localStorage
- Password hashing: **argon2** (preferred) or **bcrypt** as fallback
- Idle auto-logout for staff: 30 minutes of inactivity
- Rate limiting on login and credit password endpoints

## Payments
- **`PaymentProvider` interface** — all billing code calls this interface
- Current implementation: **mock provider** (always succeeds, records a fake transaction ID)
- Future implementation: Razorpay (drop-in replacement, no billing logic changes)

## Table Devices
- **`TableDevice` interface** — all light/hardware control calls this interface
- Current implementation: **on-screen simulator** (shows blink/off state in the UI)
- Future implementation: real IoT relay (drop-in replacement)

## Testing
- **Vitest** for business rule unit tests (billing calculations, credit limits, split validation, happy-hour boundary math)
- **Playwright** for end-to-end demo flows matching the acceptance criteria in Section 13

## Package Manager
- **npm** — use `npm install` and `npm run` scripts
- One-command setup: `npm install && npm run db:setup && npm run dev`

## Environment Variables
- All secrets and configuration live in `.env.local` (gitignored)
- A `.env.example` with placeholder values must exist in the repo
- Never commit real secrets or passwords

## Key Libraries (approved)
| Purpose | Library |
|---------|---------|
| ORM | prisma |
| Validation | zod |
| Password hashing | argon2 / bcrypt |
| PWA | next-pwa or @ducanh2912/next-pwa |
| SSE | Native Web API + Next.js route handlers |
| Testing (unit) | vitest |
| Testing (e2e) | playwright |
| Date/time | date-fns-tz (Asia/Kolkata aware) |
| CSV export | fast-csv or papaparse |
