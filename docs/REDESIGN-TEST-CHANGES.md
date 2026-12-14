# Redesign test changes

## Phase 1

- `tests/workspace_fixture.mjs`: the existing harness removes ESM imports before evaluating the portal, so explicitly supply the same new `createUI` and `money` imports to the harness. No fixture assertions, roles, records, or acceptance criteria were removed or weakened.
- `tests/redesign-ui.test.mjs`: new regression tests for integer TZS formatting (including negative and beyond safe-number range) and non-mutating filtering/sorting.

## Phase 3 — Public website and access screens

- `tests/live_public_audit.py`: S2.2 intentionally replaces the split photograph/text layout with a photo-overlay welcome screen. The previous assertion required the photograph and actions to be geometrically separate. The replacement asserts that the photograph covers the hero and the actions stay inside its bounds. Existing checks for screen fit, horizontal overflow, CTA visibility, menu focus, credits, guest lookup and other workflows remain.
- `qa/specs/redesign-public.spec.ts`: added browser checks for the cinematic hero, real photograph, four involvement cards, removed redundant band, menu sheet and focus return, theme switch, event cards, shared footer, private guest code and closed membership intake.
- These browser checks have not been executed. The existing 114 synthetic regression assertions and 29 additional in-memory checks passed. The latter were evaluated in the isolated JS harness and are not a substitute for the committed Playwright tests.

## Phase 4 — member workspace and earlier gaps

- `tests/workspace_fixture.mjs`: added attribute-selector support, focus tracking, body access and an optional signed-out fixture. The harness now exercises actual modal DOM interactions.
- `tests/proof_first_regression.mjs`: updated the Latest updates heading and opened the contribution/reply sheets to verify the same flow, privacy, intake and clarification behavior. Added checks for the disabled intake button and actual reply sheet. No financial/authorization assertions removed.
- `tests/live_staging.py`: updated the stale Gallery management navigation locator (phase 2), opened the contribution sheet, selected the event radio and added the named guest via its input, verified the optional OCR hint is hidden and injected the existing invalid-hint test value into the hidden field, reopened the sheet for the duplicate attempt, and opened support through its new button. The original submission, duplicate-prevention, private-file and backend assertions remain.
- `tests/redesign-shell.test.mjs`: new fixture tests for member/treasury/staff/admin navigation, ordinary member restrictions, repeated theme toggles and public sheet close. All three cases passed (17 assertions).
- `qa/specs/redesign-refresh.spec.js`: committed repeatable browser scheduler coverage. The exact scheduler module (Git blob 1aab0ff364d776909abcfffaedc4c8ad133b6fb4) was independently copied into the local test container, hash-verified and executed in real Chromium using a controlled clock: 15 checks passed. This is module-level browser evidence, not a production build or complete page refresh integration test.
- Existing synthetic suite: 120 assertions passed. Staging and full Playwright suites are still unrun due to unavailable checkout/dependencies.

## Phase 5 — Treasury and previous refresh gaps

- `tests/workspace_fixture.mjs`: inject the approval gate and a fixture-only FormData implementation. Add explicitly opt-in synthetic payment RPC responses and argument recording; no live calls.
- `tests/proof_first_regression.mjs`: follow the new queue tabs and details. Keep the named-guest assertion and strengthen the own-booking guard (no Send ticket for the reviewing treasurer's own booking).
- `tests/live_staging.py`: select earlier submissions and the proof/ready tabs, open the relevant detail, check the new independent-transfer checkbox, preserve the receipt fit/full-size/download byte assertions at 320/390/1440px, test the read-only event total and disabled approval, select the named booking before sending, preview reports and open the expense sheet. Existing direct backend rejection, approval race, duplicate ticket delivery and PDF checks remain. This staging file was NOT executed.
- `tests/redesign-treasury.test.mjs`: 36 synthetic assertions for approval gate, exact RPC payload, mock approval and ticket send, own payment protection, report preview/invalidation and invalid input cases. Existing regression suite 126 assertions, shell suite 17 assertions. Tests run in isolated JS harness against fetched source.
- Exact approval validation module (Git blob 8c456ceaec626bfab6fd1b9d08bfe372505e7db6) copied to local container and hash matched. Actual headless Chromium dynamically imported this module, drove a fixture Approve button and passed 15 input-gate cases. This is NOT a built-app browser test or a real transaction.

## Phase 6 — staff admission and earlier completion work

- `tests/workspace_fixture.mjs`: inject the real admission-gate module and add opt-in synthetic scan/attendance responses. Record both RPC arguments and the fixture's admitted count; model already-used, invalid, wrong-event and offline responses. Recognize the existing 1024px desktop breakpoint.
- `tests/redesign-staff.test.mjs`: 35 assertions passed, including separate p_admit:false and p_admit:true calls, stale/repeated Admit actions blocked, unchanged admission count for used tickets, malformed UUID, wrong event, event switching, connection failure and no-assignment state.
- `tests/live_staging.py`: adapted event selector and manual details, automatic check of image/camera QR, explicit Admit tap, repeat verification, treasury Back button and the gallery/announcement native-dialog replacements. Retained existing real-camera fixture, download, wrong-event, revoked, authorization, admission race and duplicate delivery assertions; this staging suite was NOT run.
- `qa/specs/redesign-admission.spec.js`: repeatable browser coverage of exact admission gate. Independently ran the same 25 checks in local Chromium with synthetic buttons, using hash-matched Git blob ddb0a7d5998f035031348ff92c222ac93aa07843. No real QR decoding or backend was involved.
- Existing synthetic regression suite: 126 PASS; navigation 17 PASS; treasury 36 PASS; staff 35 PASS. Total 214 synthetic assertions. No existing assertion was removed to obtain these results.

## Phase 7 — administration and prior completion work

- `tests/workspace_fixture.mjs`: added opt-in synthetic suspended-account, album, support, expense and archived-conversation records, and isolated deletion RPC argument recording. No real account operations.
- `tests/redesign-admin.test.mjs`: 52 assertions passed, covering overview and directory filters, owner/admin duty differences, original deletion payload with exact typed confirmation, event and settings form fields, gallery editor and read-only archive.
- `tests/live_staging.py`: adapted album creation/editing, upload/approval reopening, settings sheet, archived conversation table, and event row Attendance menu. The approval, draft visibility, publish, attendance, authorization, and other original workflow assertions are retained. Staging suite not executed.
- `qa/specs/redesign-confirmation.spec.js`: repeatable browser checks for exact typed ID and ordinary nonblank reason. Actual Chromium independently executed the hash-matched confirmation-gate.mjs (Git blob 5344dd6efb1c36d18f48af9d34aa5ce96f824287) with synthetic inputs/buttons: 16 checks, only one exact-ID action. This is a module-level test, not built-app account deletion.
- Final fetched-source regression: 126 general fixture + 17 shell + 36 treasury + 35 staff + 52 admin + 7 UI unit assertions = 273 passed. No complete app browser/staging run.
