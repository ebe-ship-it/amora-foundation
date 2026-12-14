# PHASE 1 REPORT — shared UI foundation (partial)

The uploaded master file has no Block P. This phase scope is the owner's accepted proposed design-system/component foundation. No deployment or production access.

1. Files changed: src/LiveLaunch.ts (CSS imports only); src/live/portal.mjs (import/createUI, money formatter, navIcon paths, loading skeleton); tests/workspace_fixture.mjs (inject imports into existing offline fixture).
2. Files created: src/live/ui/tokens.css, src/live/ui/components.css, src/live/ui/ui.mjs, tests/redesign-ui.test.mjs, docs/REDESIGN-TEST-CHANGES.md, this report.
3. Shared light/dark tokens, table layout and component factory available; exact integer TZS format and loading skeleton integrated. The other components are not yet wired into individual screens. Existing dialogs and notices are unchanged.
4. Checks:
   - JavaScript syntax compilation of fetched UI and portal source (ESM declarations removed for the isolated harness) → PASS.
   - New pure unit assertions executed against fetched source in isolated JS harness → 7 PASS.
   - Existing proof_first_regression.mjs assertions executed using fetched source and adapted fixture in isolated JS harness → 114 PASS. This is not a real browser or Node CLI run.
   - Exact comparison of lines containing API calls and authorization checks to dot/amora-qa → PASS.
   - New component CSS token references, raw hex colors, two breakpoints and safe DOM API scan → PASS.
   - npm view @fontsource-variable/fraunces time --json → blocked (timed out, exit 124); no dependency added.
   - npm ci, npm run typecheck, npm run build:live, Playwright and isolated hosted QA → NOT RUN; no local authenticated repository checkout or installed dependencies in the execution environment.
5. Tests updated: see REDESIGN-TEST-CHANGES.md. No existing assertions deleted or weakened.
6. Screenshots: none; no browser screenshots or physical Android evidence.
7. UNKNOWN / outstanding:
   - Exact phase 1 checks and remaining phase prompts are absent.
   - Fraunces Latin font install/version and tabular glyph widths unverified; fallback serif used.
   - Reusable component behavior, touch targets, layout/contrast, focus and receipt selection need browser testing; file picker reuses existing validation and preview helpers but is not wired into payment forms. PDF-specific icon, disabled-button helper text, toast positioning with bottom navigation, all confirmation replacements, and full page migrations are pending.
   - Existing helper locations inspected: portal.mjs baseline line 59 e(), 62 money(), 64 sum(), 68 report(), 74–75 iconPaths/navIcon(), 170 evidenceFile(), 262 focusPage(), 688 privateReceiptPreview(), 2047–2048 render(); src/main.ts line 1 Plus Jakarta Sans. No schema/RPC/role changes.
8. Rules check: prohibited directories, payment rules, role checks, data queries, existing tests and production unchanged. Phase is NOT fully verified; no claim of browser or build compliance.

STOP. Review this partial phase before continuing.
