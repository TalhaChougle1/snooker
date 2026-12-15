---
inclusion: always
---

# Security Rules Steering — The Ace Lounge

These rules are non-negotiable. Every route, query, and live event must enforce them.

## 1. Session Cookies
- Use **HttpOnly, Secure, SameSite=Strict** cookies for all sessions.
- Never store session tokens, JWTs, or user IDs in `localStorage` or `sessionStorage`.
- Staff sessions auto-expire after **30 minutes of inactivity**. Customer sessions after **24 hours**.
- On logout, invalidate the server-side session record and clear the cookie.

## 2. Role Enforcement
- Every API route handler must call `requireRole(request, ['STAFF', 'ADMIN'])` (or similar) as its first action.
- Hiding UI elements is **not** access control. The server must refuse unauthorised requests with `403 Forbidden`.
- Staff queries for activity logs, shifts, and credit actions must filter by `staffId === session.userId` on the server. A client sending a different staff ID must receive `403`.

## 3. Rate Limiting
- Login endpoint: **5 attempts per 15 minutes** per IP. Return `429 Too Many Requests` on breach.
- Credit password endpoint: **3 wrong attempts** locks that staff member's credit actions for **15 minutes** and fires a Super Admin alert. Attempts are tracked per staff ID, not per IP.
- Use an in-memory sliding window counter (or Redis if available). Restart-safe persistence is a bonus, not required for the demo.

## 4. Password Storage
- Hash all passwords with **argon2id** (preferred) or **bcrypt** (cost ≥ 12).
- **Never log passwords**, credit passwords, or raw tokens — not in console, audit log, or error messages.
- Credit passwords are stored as a separate hash field on the Staff record.

## 5. Input Validation
- Parse and validate every incoming request body with a **Zod schema** before touching the database.
- Reject unknown fields (`z.object({}).strict()` where appropriate).
- Sanitise string inputs to prevent injection; Prisma parameterises queries automatically.

## 6. Payment Integrity
- **Never trust the client's amount or success flag.**
- After a payment flow, re-fetch the payment status from the `PaymentProvider` on the server.
- Record only the server-verified amount. Any client-submitted amount is ignored.

## 7. Audit Log and Credit Ledger
- Both are **append-only**. No `UPDATE` or `DELETE` on these tables — ever.
- Corrections are **reversing entries** (a new row that negates a previous one), with a reference to the original entry.
- The Prisma schema must not expose a `delete` method on `AuditLog` or `CreditEntry` models (use `omit` or middleware).

## 8. Secrets Management
- All secrets (session secret, database URL, API keys) live in **`.env.local`** which is gitignored.
- **`.env.example`** contains placeholder values and is committed.
- No hardcoded secrets anywhere in source code.
- CI/CD pipelines must use secret injection, never plaintext env files.

## 9. CSRF Protection
- HttpOnly SameSite=Strict cookies provide CSRF protection for same-origin requests.
- For any state-changing API route called from a form, verify the `Origin` or `Referer` header matches the app's own domain.

## 10. Error Responses
- Return generic error messages to clients (`"Unauthorised"`, `"Not found"`) — never expose stack traces, database errors, or internal field names.
- Log full errors server-side only.

## 11. Concurrent Credit Requests
- Credit limit checks and credit entry creation must occur in a **single database transaction** with a row-level lock (or `SELECT FOR UPDATE` equivalent in SQLite: use a serialised transaction).
- Two simultaneous requests for the same customer must not both succeed if the combined amount exceeds ₹2,000.

## 12. Staff Privacy
- Staff members must not be able to read each other's activity logs, shift totals, or credit issuance history through the UI **or** API.
- The API must enforce this with server-side filtering, not client-side hiding.
- Staff names must not appear in other staff's activity feeds; show only "Staff" or a masked identifier in shared operational views.
