# PHASE 6 REPORT — Event staff and earlier follow-up (partial; built-app verification pending)

Scope: S5 and the owner's request to retry prior incomplete work. Exact Block P remains absent. No deployment or production data.

1. Files changed: src/live/portal.mjs, src/LiveLaunch.ts, src/live/ui/treasury.css, src/live/tours.mjs, tests/workspace_fixture.mjs, tests/live_staging.py, docs/REDESIGN-TEST-CHANGES.md, docs/REDESIGN-CODEX-BACKLOG.md.
2. Files created: src/live/ui/staff.css, src/live/ui/admission-gate.mjs, tests/redesign-staff.test.mjs, qa/specs/redesign-admission.spec.js, this report.
3. What now looks/works different:
   - Assigned event header, conditional event selector, admitted/issued counters and existing Attendance modal.
   - Compact responsive camera and image scanner, automatic verification, colored verdicts, separate explicit Admit, manual UUID entry and stale/repeated action gate.
   - Two-second successful-admission reset and conditional camera restart, visibility-aware attendance refresh and updated tours.
   - Prior treasury gaps: sticky approval/question/denial controls, Back button, reason counters and 1.5-second next-payment transition implemented.
   - All remaining window.confirm/window.prompt occurrences in portal.mjs replaced with shared accessible dialogs; original authorization and RPC payloads retained.
4. Checks run:
   - git ls-remote https://github.com/ebe-ship-it/amora-foundation.git refs/heads/redesign/ui-v2 → FAIL (DNS could not resolve github.com).
   - npm view @fontsource-variable/fraunces time --json --fetch-retries=0 --fetch-timeout=3000 → FAIL (EAI_AGAIN registry.npmjs.org).
   - git hash-object /tmp/amora-phase6/admission-gate.mjs → PASS, matches Git blob ddb0a7d5998f035031348ff92c222ac93aa07843.
   - Python Playwright + local Chromium imports exact admission-gate module and exercises synthetic check/admit buttons → 25/25 PASS.
   - Fetched-source isolated JS fixture suite → 126 regression + 17 navigation + 36 treasury + 35 staff assertions PASS (214 total).
   - JS syntax compilation; staff stylesheet defined-token/raw-hex checks; native-confirm/prompt scan (0 occurrences) → PASS.
   - npm ci, candidate typecheck/build, full Playwright/staging and physical Android checks → NOT RUN (checkout/dependencies unavailable).
5. Tests updated: see REDESIGN-TEST-CHANGES.md. Existing staging camera, duplicate, role, payment, gallery and concurrency assertions retained; selectors adapted. Added independent admission-gate coverage.
6. Screenshots saved at: none; docs/screenshots/redesign/phase-6/ awaits built-app screenshots.
7. UNKNOWN / not done:
   - Actual camera/QR decoder, scanner layout at 360x640, 2-second restart, physical Android, accessible modal focus, real receipt/PDF transport and concurrent admission with isolated backend not verified.
   - The 25 Chromium checks test the admission gate with synthetic buttons, not the full candidate. The fixture tests use mocked RPC results and do not prove database race behavior.
   - Treasury sticky action bar and 1.5-second transition implemented but exact layout/timer behavior and completion animation still need integrated checks. Shared confirmation dialogs also require full staging tests.
   - Existing source inspected: portal.mjs scanLabel ~1639, attendancePanel ~1646, showAttendance ~1701, staffView ~1711 (line numbers may shift). Fields event/token, 36-character UUID; existing staff_scan arguments p_token/p_event/p_admit and event_attendance p_event. Existing event_staff_assignments and published events queries unchanged. No extra backend calls or schema changes introduced for admission.
   - Full previous backlog remains in REDESIGN-CODEX-BACKLOG.md; Fraunces dependency not guessed or installed.
8. Rules check: no edits inside prohibited directories, no new storage keys, no schema changes, no intentional weakening of access or financial/admission rules, no production interaction. Full compliance cannot be independently certified without built-candidate checks.

STOP. Next proposed phase: administration workspace (GO PHASE 7).
