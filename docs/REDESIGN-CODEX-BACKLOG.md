# AMORA redesign — Codex completion backlog

This is the persistent handoff checklist. Read REDESIGN-RULES.md, REDESIGN-DESIGN-SYSTEM.md, REDESIGN-SCREENS.md and the phase reports before working. Continue on redesign/ui-v2. Check off an item only after implementing and independently verifying it; record the exact revision, commands and evidence. Do not deploy or modify production, payment rules, permissions, migrations, or prohibited directories.

## Phase 0 — documentation
- [ ] Obtain the missing Block P (exact phases 0–8 and acceptance checks) from the owner if available. Current phase boundaries are the owner's accepted proposed sequence, not recovered instructions.

## Phase 1 — design system
- [ ] Phase 4 retry failed with npm EAI_AGAIN (registry DNS unavailable). Install Fraunces following R2.13: run npm view @fontsource-variable/fraunces time --json, select an eligible version, install exact, inspect exports and import only Latin. Check lockfile, typecheck and build. Fallback serif is currently used.
- [ ] Verify the existing UI module with real browser tests in both themes and all seven specified viewport widths. Confirm focus, contrast, 44px targets, keyboard navigation, table semantics, sort/filter/pagination, tabular digit widths and exact integer money.
- [ ] Integrate the reusable components into actual pages as specified in subsequent phases. Do not describe scaffolds as completed page redesigns.
- [ ] Phase 4 follow-up: member receipt picker validation, PDF indicator, disabled-state helper and bottom-safe-area toast placement implemented. Browser-verify and complete reuse of the generic fileDrop helper, success/error integration in other screens. Phase 6 replaced all remaining window.confirm/window.prompt occurrences in portal.mjs with shared dialogs; verify actual dialog behavior, typed-account deletion protection and revised staging selectors.

## Phase 2 — signed-in app shell
- [ ] Run typecheck, build and real Playwright/browser QA for the candidate, including widths 320, 360, 390, 430, 768, 1024, 1440, both themes, portrait and landscape. Save evidence in docs/screenshots/redesign/phase-2/. No screenshots were captured in this chat.
- [ ] Exercise actual More sheets, sidebar, avatar menu, repeated theme toggles, workspace selector, active states, focus return, keyboard Escape, scroll and responsive transitions. Check forced password change, signed-out/public menu, locked roles, staff-only navigation, owner settings, and back/forward navigation.
- [x] Phase 4 follow-up: Gallery navigation locator updated without weakening the workflow; independent shell fixture tests added and all 17 assertions passed. Real staging execution remains pending under the build/browser task.
- [x] Phase 4 follow-up: exact scheduler module verified in real Chromium with 15 controlled-clock assertions (visibility, connectivity, idle, overlap, cleanup). Repeatable Playwright test committed.
- [ ] Verify the actual offline chip and page-level integration in the built application.
- [ ] Phase 4 follow-up: data-only refresh wired in Home, Giving, Tickets and Updates (notifications, announcements and support requests). Table row updates preserve search/filter/sort; dialog/form and stale-session guards included. Verify actual page integration, scroll/focus and simultaneous notices; Treasury overview and Payment queue also wired in phase 5. Integrate Event staff and Admin in later phases.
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

## Phase 4 — member workspace (S3)

Implemented: dashboard stats and next event, contribution sheet (radio choices, named guests, validated receipt, optional hidden OCR fields), payment history and receipt actions, proof progress, contribution totals, ticket cards/booking stepper, membership reward tiles, certificates/tasks tables, profile and support sheet; four member refresh paths. See phase report.

- [ ] Full exact-candidate checkout/build/typecheck and isolated browser/staging tests. Retried GitHub and npm from container; both failed DNS (git could not resolve github.com; npm EAI_AGAIN registry.npmjs.org). Chromium and Python Playwright launch successfully but whole candidate dependencies and assets are unavailable. No production tests.
- [ ] Run full viewport/theme and physical Android matrix; screenshots for phase 4 and previous phases. Check mobile table cards and money digit alignment, sheet keyboard/scroll/close, pending and empty states, accessibility, card flips, download buttons, dialog focus, profile and tour changes.
- [ ] Verify real event quote, max ten guest rows, blank/duplicate name validation, original receipt retry, MIME and 4 MB gates, OCR/hidden hints, submission disabled state, success/duplicate messages and receipt/ticket downloads in isolated staging. Generic fileDrop helper is not directly used by the member form: existing evidence input, preview and FormData flow were retained for safety. Reply uses the existing required form in a sheet instead of a new confirmDialog.
- [ ] Verify live refresh on all four member pages. Giving currently refreshes proof/payment/contribution/receipt rows, not the open sheet's original event choices or destination. Updates refreshes notifications, announcements and support; phase 5 aggregates simultaneous payment status notices into one message. Verify these changes, page changes, sign-out, table focus/scroll and stale result guards. Browser module scheduler passed independently; no integrated backend tests ran.
- [ ] Task Due column UNKNOWN: baseline assigned_tasks schema has id, person_id, title, done_at, created_at (baseline migration lines 535–538). No due date is loaded; do not invent one or add a migration.
- [ ] Complete any remaining exact layout requirements (payment instructions as fully redesigned copy rows, member card save buttons/typography, single-card account details), verify legacy CSS conflicts and form errors/toasts, complete missing gallery event linkage and motion checks from phase 3.

## Phase 5 — treasury (S4)

Implemented: overview and latest payments; tabbed queue with responsive detail sheet, inline private evidence, existing full-size dialog/download, duplicate indicators, independent-transfer checkbox, original approval RPC, deny/question forms, approved ticket handoff and own-payment guard; history and ledger tables/date filters, reason-confirmed reversal, expenses sheet/table, report preview before PDF. Treasury overview/queue and earlier Updates refresh paths connected; approval gate and shared form error-state fixes included.

- [ ] Full exact-candidate build and browser matrix. Phase 5 retried git ls-remote and npm view; DNS still failed for github.com and registry.npmjs.org. No dependency install or production build. 15 actual Chromium checks on the hash-matched approval module passed, 126 regression + 17 shell + 36 treasury fixture assertions passed. Run all committed tests, particularly tests/live_staging.py, in isolated Supabase before release. No real transactions or receipts were tested.
- [ ] Verify mobile sheet and desktop split layout at all seven widths/themes; test private signed receipt fetch, PDF opening, full-size zoom and original file download; verify the sticky approval/ask/deny action bar and explicit Back control added in phase 6. Exact positioning and focus restoration remain unverified in the built app.
- [ ] Verify approval/error/deny/question/legacy/duplicate/reversal/independent expense rules with actual isolated backend, including reference/date/time and event amount checks. Do NOT remove required transfer fields or backend validations. Simulated approvals do not establish database success.
- [ ] Verify selection retention, background refresh while desktop forms are open, notification delivery, automatic next-item transition. Phase 6 added 1.5s automatic next-item transition, explicit Next payment fallback, reason counters, and all three review actions in the sticky bar. Verify timer cancellation on tab changes/navigation, completion Lottie, layout and focus after async replacement.
- [ ] Overview payer names: existing Treasury overview query does not load people (only Payment queue/history/ledger do). Displays own name where known and "Payer not loaded" otherwise. Need owner authorization to change the data-query constraint if names must be displayed there. No query was added.
- [ ] Check report preview, date filters, actual PDF bytes, 1000-record limit and stale-filter invalidation; verify expenses dates/status/approval and table accessibility. No real PDF export performed.
- [ ] Previous phases: verify updated announcement/support refresh, combined status notices, validation-gate restoration, and full-ID table searching in browser. Font still blocked. Preserve remaining prior-phase tasks above.

## Phase 6 — event staff (S5)

Implemented: assigned-event title and conditional selector, two attendance counters, existing Attendance modal, responsive scanner, automatic verification (never admission) from camera/image, explicit one-shot Admit, colored/icon/text verdicts, manual UUID disclosure, two-second result reset and conditional camera restart, visibility-aware attendance polling, updated staff and treasury tours. The original event_staff_assignments/events queries and staff_scan/event_attendance RPC contracts remain. No live backend calls.

- [ ] Full exact-candidate checkout/build/typecheck and isolated staging. Retried GitHub and npm registry access; DNS still unavailable. Actual Chromium 25/25 checks on hash-matched admission-gate module and 214 synthetic portal assertions passed. Repeat complete browser suites with the built candidate.
- [ ] Verify scanner at 360x640 and remaining seven widths, light/dark, first-visit tour, landscape, accessible focus, touch targets, no horizontal overflow and manual entry. No actual built-app screenshots were captured.
- [ ] Test physical camera, simulated video QR, saved image decoding, 8 MB rejection, camera permission denied, stream cleanup, automatic verification, two-second restart, explicit Stop cancellation and event switching on the built candidate. Existing bundled /assets/jsqr.js decoder retained; local module test does not verify it.
- [ ] Verify actual isolated staff_scan and event_attendance responses, one-time admission and concurrent admission races, revoked/unpaid/wrong-event/invalid tickets, no-assignment and permission removal. Synthetic tests only exercise fixture responses; database race safety is not proven by them.
- [ ] Verify attendance dialog privacy, counter consistency and polling cleanup, admin attendance unchanged, search and real PDF export. Actual receipt/PDF and backend checks from earlier phases still pending.
- [ ] Phase 6 prior-gap follow-up: treasury sticky action bar, Back control, reason counters, timed next-item transition and accessible replacements for all remaining native confirm/prompt calls implemented in source. Confirm actual behavior/position in built app, including destructive account confirmation and original staging checks. Exact Fraunces font remains blocked by DNS.

## Later phases — not started
- [ ] Phase 7: administration (remaining admin screens).
- [ ] Phase 8: final integration, legacy cleanup and full verification.

## Release gate
Do not mark any phase production-ready without exact-candidate typecheck, production build and real browser evidence. The owner must separately authorize deployment. The live site is unchanged by these commits.
