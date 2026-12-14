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

## Phase 3 — public website and access screens (S2)

Implemented in source: shared public header/footer and menu sheet; full-first-screen photo-overlay home with original copy, existing approved image and credits, involvement cards, next event, announcements/campaigns; public/member event card grid; guest lookup/contact/application presentation; login and first-password presentation; gallery page header, year/category filtering and responsive album grid; common guide, verify, setup and credits presentation. Homepage GSAP is lazy-loaded and skipped for reduced-motion/data-saving mode; its browser integration is unverified.

- [ ] Run the exact-candidate typecheck, production build, Playwright public suite, isolated staging suite and public audit. The 114 prior synthetic assertions plus 29 additional in-memory checks passed; no browser or real backend tests ran.
- [ ] Test widths 320, 360, 390, 430, 768, 1024 and 1440 in light/dark, including short landscape and large text. Capture actual screenshots under docs/screenshots/redesign/phase-3/. Check 44px targets, 12px minimum text, contrast, keyboard focus, public menu Escape, safe areas, full hero and no clipping. Retain previous phase checks.
- [ ] Verify hero photo load/position/overlay, real content contrast, caption, footer credit link, original copy, and the full first-screen requirement. User's earlier explicit full-screen request takes precedence over S2.2's suggested 88svh/760px cap. Verify the photo itself is never mistaken for an AMORA event.
- [ ] Verify GSAP/ScrollTrigger bundled import compatibility, desktop-only parallax without exposed image edges, reduced-motion and saveData skip, cancellation and context cleanup. Add once-only reveal of announcements/campaigns that arrive asynchronously; this part of S2.2 is not implemented. Scoped GSAP context cleanup intentionally avoids globally killing other page animations.
- [ ] Verify dated/undated public and member event cards, eligibility and original registration/payment behavior, suggestion sheet form and close/focus handling, no carousel on these views. Existing adapter source files are retained.
- [ ] Complete gallery event-specific filter only if the existing loaded data supports it. Current album query contains id,title,description,photo_date,category, not an event identifier; UNKNOWN for event linkage. Do not add a query or schema field contrary to R2. Category, year and search filters are implemented. Verify real photo viewer, cover loading, keyboard/swipe and existing ThreeUI/photo-stack/recap components.
- [ ] Test guest contact configured/unconfigured, clipboard permission denied/manual paste, private 64-character lookup, valid/invalid/expired result behavior, receipt/ticket PDF/PNG and membership intake open/closed in isolated staging. Preserve existing contact rules, form fields and messages.
- [ ] Test each login route, password show/hide, forced password reset, sign-out, role rejection, inline errors and keyboard accessibility. Finish any remaining exact S2.6 single-card/160px header details and S2.7 single-card layout polish after visual review.
- [ ] Review legacy CSS overrides and compact footer tests. Check tabular digit widths after Fraunces is installed. Public Menu remains available on desktop to expose portal links and preserve existing navigation checks.
- [ ] Run the added qa/specs/redesign-public.spec.ts and updated tests/live_public_audit.py; fix genuine failures, not assertions. See REDESIGN-TEST-CHANGES.md.

## Later phases — not started
- [ ] Phase 4: member screens (S3).
- [ ] Phase 5: treasury (S4).
- [ ] Phase 6: event staff (S5).
- [ ] Phase 7: administration (remaining admin screens).
- [ ] Phase 8: final integration, legacy cleanup and full verification.

## Release gate
Do not mark any phase production-ready without exact-candidate typecheck, production build and real browser evidence. The owner must separately authorize deployment. The live site is unchanged by these commits.
