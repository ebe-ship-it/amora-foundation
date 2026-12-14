# Phase 8 — final integration, offline browser verification and handoff

## Status
All nine redesign phases have been addressed in source on redesign/ui-v2. Release verification is incomplete. Do not merge or deploy on the strength of the component results alone.

## Changes
- Shared form input hints, accessible error association and toast feedback; error-state heading; editing-safe refresh; avatar keyboard/focus behavior, replacement-tab focus, sign-out toast clearing.
- Payment copy row and role labels; money label wrapping and file-picker recovery; application reason preview; approved gallery cover previews from already loaded records; asynchronous homepage news animation and observer cleanup.
- Added qa/specs/redesign-components.spec.js and adapted existing regression error-heading assertion; updated cumulative test log and backlog.

## Actual verification
- 273/273 synthetic and unit assertions passed (126 general, 17 navigation, 36 treasury, 35 staff, 52 admin, 7 shared UI). Not real backend transactions.
- Chromium 144.0.7559.96, exact Git blob-matched shared UI, tokens, components CSS and confirmation gate: 378/378 checks across 320, 360, 390, 430, 768, 1024 and 1440px, light/dark; 14 actual component screenshots. Browser harness replaces relative dependency URL with local Blob URL only, uses synthetic data and fallback fonts, does not load full portal or legacy app CSS. First pass had 294 successful checks; visual inspection found wrapping TZS label, fixed and expanded tests.
- Three actual synthetic finance-report PDF downloads with 0/1/45 rows; 1/1/4 pages respectively; parsed without repair. Used unchanged report functions extracted from documents.mjs (5715 characters, checksum 4080551234), not the complete document adapter. Emblem asset unavailable.
- 12/12 real Chromium tests of existing evidenceFile extractor (1019 characters, checksum 108059268) for header signatures, MIME, and 4 MB limit. No actual upload or private storage verification.
- Static comparison against original redesign base: no changed files in supabase/, deploy/, or .github/; portal has no forbidden DOM insertion/eval or native window.confirm/prompt calls; new CSS token references resolve. Portal/UI syntax check passes. Named backend query and mutation sets retained; this is not a proof of authorization/business-rule equivalence.

## Evidence
User-facing archive AMORA-phase-8-browser-evidence.zip contains screenshots, JSON result summaries and synthetic PDF samples. These are not full-app screenshots and are not committed binary files.
Exact tested UI blob c1714d99c926bb80fcd74d2faff25078e4c7101b, tokens b0c2703cd95082f383c0ea9c4f307c2590ab3835, components CSS dda1da3ed92e6e7d45f1c5a29e57b41493fe6c75, confirmation gate 5344dd6efb1c36d18f48af9d34aa5ce96f824287. Tested portal blob 6b3935f7effa8057fa8d6efb66bc232b90b35181.

## Genuine blockers
git ls-remote and npm registry lookup were retried and failed at DNS resolution. Exact checkout, npm ci, full production build/typecheck, isolated Supabase/Worker/browser integration, physical camera/Android, real QR decode, private file transport and full accessibility tests remain unverified. Do not claim these passed. The exact new CI spec has not run under the repository runner; equivalent standalone Chromium checks did. The Fraunces dependency was not installed or guessed. Preserve original query/schema contracts; unresolved data limitations and prior onboarding storage-key conflict are documented in REDESIGN-CODEX-BACKLOG.md. Supplied redesign MD contains no actual Block P despite referencing it. Retain legacy CSS/adapters until tested replacement coverage proves removal safe.

## Release
No deploy, real account, financial record, schema, production file or production operation. Read REDESIGN-CODEX-HANDOFF.md and the cumulative backlog before continuing.
