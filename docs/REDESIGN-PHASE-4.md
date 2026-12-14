# PHASE 4 REPORT — member workspace and prior-phase follow-up (partial; full browser verification required)

Scope: S3 and the owner’s explicit request to retry earlier Codex tasks. Original Block P remains absent. No production deployment, records or schema changes.

1. Files changed: src/live/portal.mjs, src/LiveLaunch.ts, src/live/tours.mjs, src/live/ui/ui.mjs, tests/workspace_fixture.mjs, tests/proof_first_regression.mjs, tests/live_staging.py, docs/REDESIGN-TEST-CHANGES.md, docs/REDESIGN-CODEX-BACKLOG.md.
2. Files created: src/live/ui/member.css, tests/redesign-shell.test.mjs, qa/specs/redesign-refresh.spec.js, this report.
3. What looks/works different:
   - Member Home uses verified giving/month/awaiting-review cards, clarification alert, next event, latest updates and onboarding.
   - Giving uses contribution sheet, radio purpose, guest fields, existing receipt validation and optional hidden OCR hints, status/progress, history and giving totals tables, report and receipt actions.
   - Tickets use booking stepper and private QR/ticket cards; membership uses rewards, certificate progress/table, existing flip and downloads; tasks, support, updates and profile restyled.
   - Data-only refresh integrated into Home, Giving, Tickets and notifications within Updates; table filter/sort state retained; existing action lock applied to shared row actions.
   - Closed earlier test locator and shell fixture gaps, verified exact refresh module in Chromium, added receipt PDF indicator and safe-area toast placement.
4. Checks run:
   - git ls-remote https://github.com/ebe-ship-it/amora-foundation.git refs/heads/redesign/ui-v2 → FAIL (DNS could not resolve github.com).
   - npm view @fontsource-variable/fraunces time --json --fetch-retries=0 → FAIL (EAI_AGAIN registry.npmjs.org); no version guessed, no dependency installed.
   - Local Chromium + Python Playwright launch/smoke → PASS (not candidate).
   - Exact live-refresh.mjs Git blob 1aab0ff364d776909abcfffaedc4c8ad133b6fb4 independently hash-verified then tested in local Chromium with a controlled clock → 15 checks PASS, max concurrent refresh=1. This is module-level browser evidence, not complete app evidence.
   - Existing adapted synthetic proof-first suite on fetched candidate source → 120 assertions PASS; new shell fixtures → 17 assertions PASS; contribution sheet inspection confirms two fixture purpose radios, three hidden optional hint fields and initially disabled submission.
   - Portal/UI isolated JS syntax compilation, CSS defined-token and raw hex scans → PASS. Direct RPC call count remains 26, with existing calls reused. Home loads own("payments") as S3.1 explicitly requests.
   - npm ci, typecheck, exact-candidate production build, full Playwright and isolated backend staging, screenshots and physical Android → NOT RUN (no authenticated checkout/dependencies available).
5. Tests updated: see REDESIGN-TEST-CHANGES.md. Existing staging workflow assertions retained while adapting intended UI changes.
6. Screenshots saved at: none; docs/screenshots/redesign/phase-4/ remains pending real candidate build.
7. UNKNOWN / not done: task due date absent from loaded baseline schema (migration 20261213111937_amora_production_baseline.sql lines 535–538); no fabricated column. Member receipt flow retains the existing input/preview and FormData instead of directly replacing it with generic fileDrop. Reply uses the existing required form in a sheet, not confirmDialog. Updates refresh currently covers notifications only; Giving refresh preserves original sheet choices and destination. Treasury/staff/admin refresh still pending. Multiple status toasts, exact responsive layout, real PDF/QR/file transport, OCR, payment retry/eligibility, font, CSS and accessibility remain unverified. Earlier phase tasks not verified remain in the permanent backlog.
   - Inspected portal.mjs anchors: observeMemberData ~264, accountView ~421, homeView ~598, receiptHints ~692, privateReceiptPreview ~725, givingView ~750, ticketsView ~891, membershipView ~921, certificateList ~965, taskList ~971, updatesView ~974 (line numbers may shift).
   - Forms retained: evidence plus optional suggested_amount/reference/date; event/campaign and party payload from existing code; guest inputs produce the original names array; clarification message; support subject/message; profile name; current/new/confirm password; new ID/current password. No new financial payload fields.
8. Rules check: no production or prohibited directory changes, no new schema/RPC/storage keys, no intentional permission weakening. Full R2/R3 compliance not independently certified without build/browser checks.

STOP. Next proposed phase: treasury workspace (GO PHASE 5).
