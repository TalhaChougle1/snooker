# Changelog

Newest first.

## 2026-12-14

- Added `vercel.json` to make Vercel use the Next.js framework preset and its normal build pipeline instead of a static `dist` output directory.
- Reconciled the stale `.kiro/specs/ace-lounge/tasks.md` Phase 20 visual-overhaul checklist against real code and test evidence.
- Ticked Phase 20 in the source and portable `docs/specs/tasks.md` task records.
- Verified 103 unit tests, 0 ESLint errors with 78 warnings, and a successful production build.
- Created the portable project handoff in `HANDOFF.md`.
- Added concise coding conventions in `AGENTS.md`.
- Copied `.kiro/specs/ace-lounge` requirements, design, and tasks plus steering files into `docs/specs/`.
- Ran the idempotent seed; database seed completed successfully.
- Verified unit tests: 15 files, 103 tests passed.
- Verified Playwright: 5 E2E tests passed.
- Verified production build successfully.
- Verified lint: 0 errors and 78 existing warnings.
- Initial parallel lint/E2E attempt encountered workspace race/artifact issues; a subsequent sequential lint and E2E rerun passed.
