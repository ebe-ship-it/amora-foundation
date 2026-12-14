# Redesign test changes

## Phase 1

- `tests/workspace_fixture.mjs`: the existing harness removes ESM imports before evaluating the portal, so explicitly supply the same new `createUI` and `money` imports to the harness. No fixture assertions, roles, records, or acceptance criteria were removed or weakened.
- `tests/redesign-ui.test.mjs`: new regression tests for integer TZS formatting (including negative and beyond safe-number range) and non-mutating filtering/sorting.

## Phase 3 — Public website and access screens

- `tests/live_public_audit.py`: S2.2 intentionally replaces the split photograph/text layout with a photo-overlay welcome screen. The previous assertion required the photograph and actions to be geometrically separate. The replacement asserts that the photograph covers the hero and the actions stay inside its bounds. Existing checks for screen fit, horizontal overflow, CTA visibility, menu focus, credits, guest lookup and other workflows remain.
- `qa/specs/redesign-public.spec.ts`: added browser checks for the cinematic hero, real photograph, four involvement cards, removed redundant band, menu sheet and focus return, theme switch, event cards, shared footer, private guest code and closed membership intake.
- These browser checks have not been executed. The existing 114 synthetic regression assertions and 29 additional in-memory checks passed. The latter were evaluated in the isolated JS harness and are not a substitute for the committed Playwright tests.
