# PHASE 5 REPORT — Treasury and prior-phase follow-up (partial; isolated production-build verification pending)

Scope: S4 Treasury, plus the owner's request to retry unfinished earlier tasks. Original exact phase prompts are absent. No production deployment, actual payments or database changes.

1. Files changed: src/LiveLaunch.ts, src/live/portal.mjs, src/live/ui/ui.mjs, tests/workspace_fixture.mjs, tests/proof_first_regression.mjs, tests/live_staging.py, docs/REDESIGN-TEST-CHANGES.md, docs/REDESIGN-CODEX-BACKLOG.md.
2. Files created: src/live/ui/treasury.css, src/live/ui/treasury-validation.mjs, tests/redesign-treasury.test.mjs, this report.
3. What now looks/works different:
   - Treasury overview uses review, ready-to-send, waiting-for-member and ledger cards; payment queue is tabbed, with desktop detail and mobile sheet.
   - Receipt preview, private full-size viewing/download, duplicate warnings, checked-transfer approval, ask/deny and approved-ticket handoff. Own payments have no decision/send controls.
   - Payment history/ledger tables, date filters and totals; audited reversal confirmation; expense proposal sheet and report preview before PDF.
   - Treasury overview and queue refresh data without redrawing entire page. Previous Updates refresh now includes support requests and announcements; simultaneous proof notices grouped; validation gates restored after failed form submissions.
   - Exact approval module tested in Chromium; synthetic approval/send payloads and report preview tested.
4. Checks run:
   - git ls-remote https://github.com/ebe-ship-it/amora-foundation.git refs/heads/redesign/ui-v2 → FAIL (could not resolve github.com).
   - npm view @fontsource-variable/fraunces time --json --fetch-retries=0 --fetch-timeout=4000 → FAIL (EAI_AGAIN registry.npmjs.org).
   - git hash-object /tmp/amora-phase5/treasury-validation.mjs → PASS, matches GitHub blob 8c456ceaec626bfab6fd1b9d08bfe372505e7db6.
   - Python Playwright + local headless Chromium dynamically imports exact validation module and tests button gating → 15/15 PASS.
   - Existing synthetic proof-first regression → 126 assertions PASS; shell → 17 PASS; treasury → 36 PASS in isolated JS harness on fetched source, including no approval RPC while unchecked, exact EAT-to-UTC RPC payload, mock ticket send and report invalidation.
   - Isolated JS syntax compilation and treasury CSS defined-token/raw-hex scan → PASS.
   - npm ci, candidate typecheck/build, full Playwright/staging/physical Android, actual receipt/PDF/backend checks → NOT RUN (checkout/dependencies unavailable).
5. Tests updated: see REDESIGN-TEST-CHANGES.md. Existing backend assertions retained; UI locators and controls adapted to new layout. Staging not executed.
6. Screenshots saved at: none (docs/screenshots/redesign/phase-5/ pending real candidate build).
7. UNKNOWN / not done:
   - Overview's existing query does not load payer names, so unknown names explicitly show Payer not loaded; no extra query added.
   - Existing required treasury approval fields remain amount, reference, transfer date and time. Event total read-only; checked-transfer gate. Cannot safely remove required fields without modifying forbidden backend rules.
   - Approval/send actual server responses, receipt download, report PDF, role changes, concurrency/duplicate behavior, responsive layout and accessibility not tested with real isolated backend.
   - Sticky three-action bar, reason character counter, explicit Back control, and 1.5s automatic next selection not complete; current UI provides Close, inline actions and explicit Next payment. Full completion animation and focus behavior pending. Earlier work remaining tracked in Codex backlog.
   - Inspected source anchors after edits: portal.mjs updatesView ~980, financialReportsView ~1405, loadEvidence ~1479, openPaymentEvidence ~1487, treasurerView ~1527. Original approval arguments p_id/p_amount/p_reference/p_paid_at; response p_id/p_status/p_reason; send p_id; reversal p_id/p_reason; expense p_title/p_amount; report kind/record/start/end. Reused existing queries and RPC contracts, no new schema.
8. Rules check: no edits inside prohibited directories, no new storage keys/schema/external hosts, no intentional permission weakening or production changes. Full compliance not certified without full isolated candidate tests.

STOP. Next proposed phase: event staff workspace (GO PHASE 6).
