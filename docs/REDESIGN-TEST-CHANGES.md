# Redesign test changes

## Phase 1

- `tests/workspace_fixture.mjs`: the existing harness removes ESM imports before evaluating the portal, so explicitly supply the same new `createUI` and `money` imports to the harness. No fixture assertions, roles, records, or acceptance criteria were removed or weakened.
- `tests/redesign-ui.test.mjs`: new regression tests for integer TZS formatting (including negative and beyond safe-number range) and non-mutating filtering/sorting.
