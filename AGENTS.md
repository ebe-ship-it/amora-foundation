# AMORA Foundation — Codex working instructions

## Current AMORA development and QA — applies before the historical import notes

AMORA already has a deployed production application and completed release checks. Continue from the latest verified integration/release revision; do not restart the prototype or re-import its archive. The early import and design notes below are historical where they contradict the current application and approved homepage. Preserve production records, declared roles, payment destinations, intake settings and ticket behavior.

- Read [docs/AMORA-QA.md](docs/AMORA-QA.md) and the [coverage register](docs/AMORA-QA-COVERAGE.md) before touching production paths.
- Reproduce defects through a browser in disposable loopback staging with synthetic accounts and files. Use the checked-in Playwright planner → generator flow; the healer may repair stale locator or fixture assumptions only and cannot weaken a valid assertion. Chrome DevTools MCP is loopback-only and uses a disposable anonymous browser profile.
- For corrective work, separate diagnosis, source repair, and independent verification. Require the exact candidate's green tests before any separately authorized deployment. No CI or QA agent can deploy, spend money, change production data or send real messages. Never use exploit development or offensive testing.
- Run the targeted browser regression and the hosted isolated suite after changes to routes, styling, forms, state, API calls, database rules, deployments, or packages. Record new gaps and failures explicitly, including physical Android checks not performed.


## First task: finish importing the original development archive

This repository is a PARTIAL import of the actual v0.1 prototype. The original source files already committed have been checked against the local Git blob hashes. Do not start a redesign or claim the import is complete before restoring the original archive.

The user will upload `amora-foundation-build-v0.1.zip` at the repository root. Once present, inspect its contents and extract it into a temporary directory. The archive has an `amora-build/` top-level directory. Copy the contents of that directory, including dotfiles, to the repository root. Preserve this AGENTS.md and the import status document. For example, after checking the archive paths are safe:

```sh
tmp=$(mktemp -d)
unzip -t amora-foundation-build-v0.1.zip
unzip -q amora-foundation-build-v0.1.zip -d "$tmp"
cp -a "$tmp/amora-build/." .
git status --short
```

The archive contains 88 original files. Verify their presence and compare contents with the archive before recording the import as complete. The original UI pack and both approved design screenshots are inside it. Preserve all licenses, original sources, tests, and attributions. Do not fabricate missing files. If the archive is unavailable, state that explicitly and do not claim the 43 resources are present. Do not delete the archive until extraction and verification succeed.

## Scope

Continue the existing project rather than starting an unrelated template. The HTML/JS prototype is a local demonstration; its role picker, simulated financial records and browser storage are NOT authentication or a production database. The SQL migration is an untested first draft. No deployment, real authentication, live database testing or genuine payment processing has occurred.

Deliver a secure, accessible mobile-first React + TypeScript + Vite + Tailwind application, with React Router, TanStack Query, validated forms (React Hook Form/Zod), Supabase Auth/PostgreSQL/private Storage, and the original UI pack. Resolve compatible dependencies and pin a lockfile. Add Vitest, Playwright and database security tests. Use fictional data only.

## Budget and infrastructure

Target TZS 0 paid infrastructure. Use GitHub Free, Cloudflare Pages, Supabase Free, and a legitimate free transactional email provider after checking official limits. Refer to https://github.com/ripienaar/free-for-dev for alternatives. Do not purchase a domain, activate paid services, enable metered billing, or enter payment details. Report limits, free-tier inactivity, backups, SMTP constraints, and any unavoidable compliance costs. No permanently free custom domain is secured. Never claim external account access, deployment or testing unless actually completed.

## Visual requirements

Use the approved light and dark screenshots in docs. Premium minimal fintech design: white/soft neutral light theme, deep charcoal dark theme, emerald green accent, bold large verified TZS amounts, amber pending, red errors, Plus Jakarta Sans, Lucide icons, spacious responsive design, short English labels. No generic charity stock imagery, invented statistics, excess gradients, glassmorphism or fabricated testimonials. Use real approved AMORA photographs when provided; otherwise explicit placeholders or empty states.

## UI pack — all 43 resources

Read vendor/START-HERE.txt, all credits/licenses, carousel SHA256SUMS, and docs/UI-INTEGRATION.csv. Maintain a per-resource integration/test/license manifest. Preserve these four distinct carousel assignments:

1. SmoothUI Coverflow: upcoming events on the logged-in welcome page. The final slide is always a functional Suggest an Event card.
2. ThreeUI Gallery: immersive foundation photo gallery.
3. Aceternity Photo Stack: past event memories and charity highlights.
4. Codrops GSAP 3D Scroll Carousel: special event recap and impact story pages.

Integrate the 15 dotLottie assets (payment-success, charity, giving-heart, award-badge, certificate, payment-error, payment-spinner, payment-success-alternate, completion-check, notification-bell, empty-notifications, loading-spinner, loading-error, generic-error, transactions) into corresponding genuine app states. Use all six Rive assets: toggle for appearance, checkmark-box for selections, kellia-button for membership requests, ryuhei-button for event registration, download-progress for documents, interactive-progress for milestones. Inspect real state machines. Integrate all seventeen Uiverse controls as accessible scoped React variants. Preserve the existing pink-panda theme toggle adaptation or improve it.

Woven Cloth is an integration brief only, not bundled implementation. Read vendor/prompts/woven-cloth-integration.md, retrieve the specified source when permitted, verify hashes and license, and integrate the exact component in the membership experience. Document any blocker instead of faking source equivalence.

Additional motion: rolling totals, verified-payment confetti, receipt print/tear, swinging/flipping member card, holographic awards, gift opening, progress rings, scanner feedback, bottom sheets, animated charts, skeletons and transitions. Lazy-load WebGL and animation runtimes; respect reduced motion and provide lightweight Android fallbacks. Never celebrate verified payment merely on submission.

## Core user experience

Public site: events, campaigns, foundation information, guest access, member login, gallery, announcements, support, approved transparency summaries. Logged-in home opens with upcoming events and event suggestion carousel, not the contribution dashboard. Separate Giving page shows verified lifetime total, this month's verified giving, pending payments and filterable history. Mobile bottom navigation includes Home, Giving, Events, Membership, Profile.

Roles: public visitor, guest, member, event staff, treasurer, leader, administrator, IT officer, organization owner. Allow multiple roles; enforce permissions server-side. Real registration/login/logout, email verification, password recovery, secure invitations, account activation/suspension, admin MFA, secure initial owner setup, and handover. Never expose passwords or privilege keys.

Guests can contribute and attend eligible events without a permanent account. Unique shared person identity, expiring revocable passwordless credentials, manual admin addition and invitations, private history and receipts/tickets. Guests do not count as official members. Membership application asks exactly full name, why join AMORA, and what they can contribute apart from money. Authentication contact information is separate. Membership administrators (not treasurers merely because of their role) approve/reject. After approval and secure identity verification, convert guest to member without duplicate records or lost contributions, attendance, receipts or tickets.

## Finance and tickets

AMORA initially records transfers to an approved treasurer account; it is not a payment gateway. Submit exact TZS amount, payment method/date, transaction reference, purpose, optional event/campaign, private evidence. The treasurer verifies the actual account transaction; screenshot alone never approves payment. Pending, verified, rejected, needs correction, reversed. Prevent duplicate references and concurrent verification. Atomic verified contribution, ledger, receipt metadata, eligible ticket allocation and notification outbox. Exact integer/numeric TZS arithmetic. Support historical/cash records, corrections/reversals, expenses and approval, reconciliation against account statements, reports and CSV/XLSX/PDF exports. Never pretend ledger is live bank balance.

Premium contribution receipt and separate event pass, PDF/PNG downloads, unique serial numbers, genuine QR. For eligible event tickets, prominent alert: "Your payment has been verified. Download and save your QR ticket now. You will need to present it at the event entrance. Keep your ticket private and do not share it with anyone else." Provide PDF/PNG, View ticket, Remind me later, permanent authorized ticket section and reminders before events. Do not pretend browser download completion is guaranteed.

Authorized event staff scanner reads genuine QR random ticket ID, returns minimal attendee/event/admission status, detects wrong event, revoked, unpaid, already used and invalid tickets. Atomic one-time check-in with event-specific staff authorization. Manual lookup fallback. Attendee can present saved ticket offline; staff normally require online authoritative verification. No personal data embedded in QR. Support free and complimentary authorized admission without fake payment.

Events: create/edit/publish/postpone/cancel, capacity enforced concurrently, paid/free, guests allowed, posters, venue/date/deadline, registration, reminders, invitations, attendance, financial summaries, suggestions. Campaigns: verified totals and goals.

## Membership, recognition and operations

Interactive member card with name, photo/initials, unique ID, join date, status, leadership role, minimal identification QR, static PDF/PNG. Rewards and achievements MUST appear immediately below the member card. Locked/unlocked badges, progress, certificates and gifts. Proposed configurable milestones: first verified giving; three consecutive qualifying months for streak; six for Consistent Giver Certificate; top contributor for approved period; ten verified volunteer activities; ten eligible events; five charity projects; approved leadership term; one-year commitment; three-year legacy; exceptional service. Recognize nonfinancial volunteering as well as giving. Automatically evaluate verified activity, notify near milestones, prevent duplicate awards. Leadership/special recognition requires administrative approval. Issue official certificate with recipient, achievement, date, authorized signature, serial, verification QR, PDF/PNG and revocation. Physical gifts have approved budgets and collection records; no automatic spending. Public rankings only with consent.

Admin pages: members, guests, invitations, applications, profile corrections, account suspension, permissions, events, staff, attendance, campaigns, volunteers, leadership terms, achievements, certificates, gifts, announcements, votes, tasks, suggestions, gallery, support, reports, audit, settings. Treasurer pages: verification, evidence, historical payment, reversals, ledger, expenses, approval, reconciliation and exports. Additional modules: fundraising, internal voting, private/anonymous suggestions, event suggestions, tasks, volunteering, approved gallery, support, contribution targets, notifications, transparency, handover. All functional, not decorative buttons.

## Backend and security

Review original supabase/001_core.sql; it is NOT production-ready. Add versioned migrations for shared people/member/guest identities, membership applications/reviews/transitions, roles/leadership terms, payments/evidence/accounts, contributions/allocations/ledger/receipts, expenses/approvals/reconciliation/campaigns, events/registration/tickets/attendance/staff/suggestions, volunteers, achievements/rules/progress/certificates/gifts, notifications/outbox/preferences, polls/votes/tasks/gallery/support/settings/audit. Database schema may consolidate logically.

Deny by default RLS, backend permission checks, least privilege, secure function search paths and EXECUTE grants, session/suspension checks, admin MFA, secure initial role bootstrap, hashed revocable guest credentials, rate limits, file size/type validation, signed URLs, private buckets, unique constraints, transactional and retry-safe workflows, immutable audit logs, backups and restoration tests. Test with separate identities. No direct privileged client writes. Never put service keys/passwords in GitHub or browser. UTC storage; Africa/Dar_es_Salaam display. Review Tanzania privacy and cross-border hosting requirements before any real personal/financial data collection.

Real in-app notifications; configured free SMTP for verification/recovery and events/payments/awards when available, outbox/retry. Do not pretend email delivery. PWA manifest/icons, safe public shell cache, no unrestricted private financial data caching. Test budget Android widths and graceful graphics fallback.

## Deliverables and acceptance

Implement rather than merely plan. Preserve local prototype as behavioral reference. Test actual builds, lint/type checks, unit/database/browser tests, separate account access, duplicate and concurrent finance operations, guest conversion, ticket QR decoding/check-in/capacity, rewards, PDF/PNG, responsive themes, supplied assets and backups. Record exact commands and true results; explicitly mark untested items. Deliver code, lockfile, migrations, functions, policies, manifest, credits/licenses, screenshots, environment examples, Cloudflare configuration, security/setup/backup instructions and a feature completion/blocker/cost report. Maintain README. If credentials or dependencies unavailable, finish all feasible local work and give exact setup steps. No real data before security and compliance clearance. No paid services without authorization.
