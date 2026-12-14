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
