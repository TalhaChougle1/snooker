# Agent Rules

## Source of Truth
- Read `HANDOFF.md`, `docs/specs/`, `README.md`, and `.kiro/steering/` before editing.
- This is an incremental Next.js project. Do not redesign or rebuild it.
- Specs are documentation; verify behavior in code and tests before claiming it works.

## Stack and Layout
- Next.js App Router, React, TypeScript strict mode, Tailwind CSS, Prisma 7, SQLite.
- Keep route handlers thin: validate with Zod, authorize, then call `lib/` business logic.
- Money is integer paise. Use UTC timestamps and Asia/Kolkata only for business-time calculation.
- Use PascalCase React components, kebab-case source files, and Prisma PascalCase models.

## Security
- Never commit `.env.local`, database files, secrets, API keys, real passwords, or personal data.
- Every API/SSE operation must enforce server-side role and branch scope.
- Keep audit and credit ledgers append-only. Never expose passwords or stack traces.
- Never trust client payment amounts or success flags; recalculate and verify server-side.
- Public QR routes must expose only the selected table's safe public state.

## UI
- Preserve the dark snooker-felt, green/gold, glass, tabular-numeric, and accessible theme.
- Use existing shared components and `app/globals.css` tokens. Keep body text >=16px and labels >=14px.
- No raw IDs or enum codes in user-facing text.

## Validation
- Run the smallest relevant Vitest/Playwright check, then `npm run lint` and `npm run build`.
- Record test results and failures in `HANDOFF.md`; update `docs/CHANGELOG.md` for work sessions.
- Do not delete unrelated files or revert existing dirty changes.

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->
