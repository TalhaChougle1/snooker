---
inclusion: always
---

# Project Structure Steering — The Ace Lounge

## Directory Layout

```
ace-lounge/
├── prisma/
│   ├── schema.prisma          # Single source of truth for all models
│   ├── migrations/            # Prisma migration files
│   └── seed.ts                # Seed script: tables, staff, customers, sessions, credit
├── public/
│   ├── icons/                 # PWA icons (192, 512 px)
│   ├── manifest.json          # PWA manifest
│   └── sounds/                # Notification sounds (time-over alert)
├── src/
│   ├── app/                   # Next.js App Router
│   │   ├── (auth)/
│   │   │   └── login/
│   │   ├── (staff)/           # Layout: staff session guard
│   │   │   ├── reception/     # Table grid
│   │   │   ├── session/[id]/  # Session detail + billing
│   │   │   ├── customers/
│   │   │   ├── bookings/
│   │   │   └── credit/        # Credit modal flows
│   │   ├── (admin)/           # Layout: Super Admin guard
│   │   │   ├── dashboard/
│   │   │   ├── activity/
│   │   │   ├── credit-ledger/
│   │   │   └── settings/
│   │   ├── (customer)/        # Layout: customer session guard
│   │   │   └── portal/
│   │   ├── display/[tableId]/ # Public table display screen
│   │   └── api/
│   │       ├── auth/
│   │       ├── tables/
│   │       ├── sessions/
│   │       ├── billing/
│   │       ├── credit/
│   │       ├── bookings/
│   │       ├── memberships/
│   │       ├── customers/
│   │       ├── admin/
│   │       └── events/        # SSE stream
│   ├── lib/
│   │   ├── auth.ts            # Session helpers, role guards
│   │   ├── billing.ts         # All billing calculations (unit-tested)
│   │   ├── timer.ts           # Server-side timer logic
│   │   ├── credit.ts          # Credit limit checks and transactions
│   │   ├── booking.ts         # Booking rules and refund logic
│   │   ├── audit.ts           # Append-only audit log writer
│   │   ├── payment/
│   │   │   ├── interface.ts   # PaymentProvider interface
│   │   │   └── mock.ts        # Mock implementation
│   │   ├── device/
│   │   │   ├── interface.ts   # TableDevice interface
│   │   │   └── simulator.ts   # On-screen simulator
│   │   └── db.ts              # Prisma client singleton
│   ├── components/
│   │   ├── ui/                # Primitives (Button, Badge, Modal, etc.)
│   │   ├── tables/            # TableCard, TableGrid, TableDisplay
│   │   ├── billing/           # BillBreakdown, SplitEditor
│   │   ├── credit/            # CreditModal, CreditPasswordInput
│   │   ├── bookings/          # BookingSlotPicker, BookingCard
│   │   └── admin/             # RevenueChart, ActivityTable, StaffTimeline
│   ├── hooks/                 # React hooks (useSSE, useTimer, useSession)
│   └── types/                 # Shared TypeScript types and Zod schemas
├── tests/
│   ├── unit/                  # Vitest — billing, credit, booking rules
│   └── e2e/                   # Playwright — acceptance flows
├── .env.example
├── .env.local                 # Gitignored
├── next.config.ts
├── tailwind.config.ts
├── vitest.config.ts
├── playwright.config.ts
└── README.md
```

## Naming Conventions
- Files: `kebab-case.ts` for all source files
- React components: `PascalCase.tsx`
- Database models: `PascalCase` (Prisma convention)
- API route handlers: `route.ts` inside `app/api/[path]/`
- Environment variables: `SCREAMING_SNAKE_CASE`

## Route Groups
Use Next.js route groups `(auth)`, `(staff)`, `(admin)`, `(customer)` to apply layout-level guards without polluting the URL.

## Co-location Rule
Business logic lives in `src/lib/`, never inline in route handlers or components. Route handlers call lib functions; they do not compute billing, check limits, or validate credit themselves.

## Interface Implementations
`PaymentProvider` and `TableDevice` implementations are selected at startup via environment variable (`PAYMENT_PROVIDER=mock`, `TABLE_DEVICE=simulator`). The DI binding lives in `src/lib/providers.ts`.
