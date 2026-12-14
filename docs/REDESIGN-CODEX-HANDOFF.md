# Codex handoff — complete the AMORA redesign release

Branch: redesign/ui-v2. Do not start from main, recreate completed screens, deploy, or modify production. Read REDESIGN-RULES.md, REDESIGN-DESIGN-SYSTEM.md, REDESIGN-SCREENS.md, REDESIGN-CODEX-BACKLOG.md, REDESIGN-TEST-CHANGES.md and REDESIGN-PHASE-8.md first. Earlier reports record each phase.

## Priority 1 — establish reproducible checkout/build
1. In an authorized Codex workspace with network and repo access, check out the exact branch; inspect git status/log and compare against the original redesign base.
2. Run npm ci, the repository typecheck/build scripts, and the existing packaged Worker smoke test. Read package.json and existing test instructions for exact commands; do not invent scripts.
3. Install the specified Fraunces variable font only after querying npm release metadata (R2.13); choose an eligible version, use exact version and lockfile, verify import and no external font requests. Confirm actual tabular digits.
4. Run node tests/proof_first_regression.mjs and node --test tests/redesign-*.test.mjs. Run the existing Playwright/public audit/staging suites, including qa/specs/redesign-components.spec.js, in their documented runner. Do not weaken assertions.

## Priority 2 — real isolated application testing
Run the existing isolated QA workflow only if confirmed nondeploying/no-cost; otherwise use a local isolated test stack. Never use live credentials, payment destinations or personal records. Verify actual Auth/role scoping and forced password change, admin issue/reset/duties/delete, settings password gates, public access, member payment/upload retries and duplicate handling, independently verified treasury approval/denial/clarification/reversal, report filters/actual document downloads, event and gallery publication/privacy, staff QR camera/image/manual admission and races, sign-out/visibility/offline refresh, all navigation and notifications.

## Priority 3 — visual evidence and polish
At widths 320/360/390/430/768/1024/1440, both themes and landscape, use the full compiled app, inspect screenshots, run axe and keyboard/focus tests, verify touch targets, overflow, legacy CSS interactions, safe-area and dialog positioning. Capture screenshots in the documented repo folders; no real data. Complete source gaps listed in backlog, including unresolved motion/adapter and accessible filter interactions. Only remove legacy code when full replacement coverage proves it is unused. Do not invent missing schema fields or unauthorized calls.

## Priority 4 — review release gate
Report exact candidate commit, commands, pass/fail counts, screenshot locations, actual blockers, and all changes to tests. Check off only independently verified tasks in REDESIGN-CODEX-BACKLOG.md. If a requirement conflicts with R2 or existing backend contracts, stop that task and document it. No deployment or production writes until owner separately approves after full verification.

## Evidence already available
273 synthetic/unit assertions, 378 isolated real Chromium shared UI assertions, 14 screenshots, three synthetic report PDFs, 12 receipt signature cases. These are useful verified component evidence, not proof that the complete website is ready. Reuse the new regression tests; do not repeat a redesign from scratch.
