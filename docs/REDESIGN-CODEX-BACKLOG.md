# AMORA redesign — Codex completion backlog

This is the persistent handoff checklist. Read REDESIGN-RULES.md, REDESIGN-DESIGN-SYSTEM.md, REDESIGN-SCREENS.md and the phase reports before working. Continue on redesign/ui-v2. Check off an item only after implementing and independently verifying it; record the exact revision, commands and evidence. Do not deploy or modify production, payment rules, permissions, migrations, or prohibited directories.

## Phase 0 — documentation
- [ ] Obtain the missing Block P (exact phases 0–8 and acceptance checks) from the owner if available. Current phase boundaries are the owner's accepted proposed sequence, not recovered instructions.

## Phase 1 — design system
- [ ] Install Fraunces following R2.13: run npm view @fontsource-variable/fraunces time --json, select an eligible version, install exact, inspect exports and import only Latin. Check lockfile, typecheck and build. Fallback serif is currently used.
- [ ] Verify the existing UI module with real browser tests in both themes and all seven specified viewport widths. Confirm focus, contrast, 44px targets, keyboard navigation, table semantics, sort/filter/pagination, tabular digit widths and exact integer money.
- [ ] Integrate the reusable components into actual pages as specified in subsequent phases. Do not describe scaffolds as completed page redesigns.
- [ ] Complete receipt picker preview and PDF icon, disabled-state explanatory text, toast safe-area positioning, confirmation dialog replacements and success/error integration where the spec permits. Preserve existing validation and server calls.

## Phase 2 — signed-in app shell
- [ ] Run typecheck, build and real Playwright/browser QA for the candidate, including widths 320, 360, 390, 430, 768, 1024, 1440, both themes, portrait and landscape. Save evidence in docs/screenshots/redesign/phase-2/. No screenshots were captured in this chat.
- [ ] Exercise actual More sheets, sidebar, avatar menu, repeated theme toggles, workspace selector, active states, focus return, keyboard Escape, scroll and responsive transitions. Check forced password change, signed-out/public menu, locked roles, staff-only navigation, owner settings, and back/forward navigation.
- [ ] Update the stale Gallery management locator in tests/live_staging.py to the specified Gallery navigation label, retaining the underlying gallery workflow assertions. Record it in REDESIGN-TEST-CHANGES.md. The attempted test update/new test write was blocked in this session and was not committed. Add independent shell regression coverage.
- [ ] Test the offline chip and live-refresh.mjs scheduler (visibility, online/offline, idle cadence, overlap, cleanup). The scheduler exists but is not wired to views.
- [ ] Implement S1 data-only refresh across Home, Giving, Tickets, Updates, Treasurer, Payment queue, Event staff and Admin using only existing queries. Preserve forms, unsaved input, dialogs and scroll; compare old and new data for single-delivery status toasts. Guard against stale results and session changes.
- [ ] Complete bell data refresh and confirm read semantics. Baseline notifications schema has read_at; current bell uses unread counts from already-loaded Home/Updates rows only. Do not add an unauthorized Updates destination to Admin. Do not add database writes or queries that conflict with R2. Document conflicts rather than inventing a mark-read API.
- [ ] Check old navigation CSS conflicts and existing onboarding storage against the redesign rules. Remove obsolete CSS at final cleanup only after replacement coverage. No new storage keys added in phase 2.
- [ ] Review avatar close/focus behavior, menu active semantics, duplicate hidden navigation accessibility, and 200ms page-entry motion. Legacy page-entry animations remain pending migration.

## Later phases — not started
- [ ] Phase 3: public website and access screens (S2).
- [ ] Phase 4: member screens (S3).
- [ ] Phase 5: treasury (S4).
- [ ] Phase 6: event staff (S5).
- [ ] Phase 7: administration (remaining admin screens).
- [ ] Phase 8: final integration, legacy cleanup and full verification.

## Release gate
Do not mark any phase production-ready without exact-candidate typecheck, production build and real browser evidence. The owner must separately authorize deployment. The live site is unchanged by these commits.
