# PHASE 2 REPORT — application shell (partial; Codex verification required)

Scope: S0 signed-in navigation and application shell, plus S1 refresh groundwork. The exact phase prompts were absent from the uploaded master file; this follows the proposed sequence accepted by the owner.

1. Files changed: src/live/portal.mjs; src/LiveLaunch.ts.
2. Files created: src/live/ui/shell.css; src/live/ui/live-refresh.mjs; docs/REDESIGN-CODEX-BACKLOG.md; this report.
3. What changed: role-scoped desktop sidebar, mobile bottom bar with More sheet, workspace switcher, avatar controls, theme switch, staff-specific navigation, offline chip and notification count from already-loaded data. The refresh scheduler is a scaffold, not a working page-refresh integration.
4. Checks run:
   - JavaScript syntax compilation in isolated JS harness → PASS.
   - Existing proof-first synthetic fixture suite against changed portal → 114 assertions PASS.
   - Inspected member, treasury, staff and administrator navigation DOM in synthetic fixtures → PASS (not a browser layout check).
   - New shell stylesheet token references and raw-hex scan → PASS.
   - npm typecheck, production build, real browser tests, physical Android and screenshot capture → NOT RUN.
   - New shell test and existing gallery navigation locator adjustment → BLOCKED; changes not committed.
5. Tests updated: none. The Gallery management → Gallery label change requires a corresponding locator update, without deleting any assertion. See Codex backlog.
6. Screenshots: none; no browser evidence.
7. UNKNOWN / unfinished: see REDESIGN-CODEX-BACKLOG.md (all phases). Main phase 2 gaps: page-specific data-only refresh, notification change toasts, browser validation of layout/accessibility/menus, stale locator, motion cleanup and exact acceptance checks. Read-only source inspection found notifications.read_at in the existing baseline schema (line 21). No new notification query or mark-read API was invented.
8. Rules check: no deployment, spending, production records, Supabase migrations, API query changes or weakened role checks. Existing public pages and legacy styles retained for their later phases. No claim that the full phase is verified.

STOP. Next proposed phase: public website and access screens (GO PHASE 3).
