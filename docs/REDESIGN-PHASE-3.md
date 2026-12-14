# PHASE 3 REPORT — public website and access screens (partial; Codex verification required)

Scope: S2 of REDESIGN-SCREENS.md and the proposed phase sequence accepted by the owner. Block P is absent. The source implements the new presentation, but a browser build is not verified.

1. Files changed: src/live/portal.mjs; src/LiveLaunch.ts; src/live/ui/tokens.css; tests/live_public_audit.py; docs/REDESIGN-TEST-CHANGES.md; docs/REDESIGN-CODEX-BACKLOG.md.
2. Files created: src/live/ui/public.css; src/live/ui/public-motion.mjs; qa/specs/redesign-public.spec.ts; this report.
3. What looks/works different: shared header/footer and modal public menu; full-first-screen hero using the existing Botanical Gardens photograph, original copy and credits; four involvement cards and next-event panel; responsive public/member event cards with dated/undated groups; guest lookup with Paste and intake-gated membership application; login, verification, guide, credits, gallery and first-password presentation.
4. Checks run:
   - JavaScript compilation of fetched portal and public motion source in isolated harness → PASS.
   - Existing proof-first synthetic fixture suite → 114 assertions PASS.
   - Additional in-memory checks of eight public routes, shared footer, four involvement cards, removed quick band, caption, event grid, guest intake and style tokens → 29 assertions PASS.
   - Direct api.rows and api.rpc call counts preserved (26 direct RPC calls before and after); no schema edits. Existing queries/payloads were retained in the edited source. Redundant carousel adapter path removed as S2.3 requires.
   - CSS token references and raw-hex component-style scan → PASS.
   - npm ci, npm run typecheck, npm run build:live, real Playwright/public audit, isolated backend, screenshot and physical Android checks → NOT RUN.
5. Tests updated and why: tests/live_public_audit.py replaces the retired split-image geometry assertion with photo coverage and CTA containment checks; qa/specs/redesign-public.spec.ts adds public acceptance tests. No browser results claimed. See REDESIGN-TEST-CHANGES.md.
6. Screenshots saved at: none; docs/screenshots/redesign/phase-3/ is for Codex evidence.
7. UNKNOWN / not done: event-linked gallery filtering (loaded albums have no event identifier); asynchronous news/campaign GSAP reveal; exact S2.6/S2.7 single-card layout polish and all actual build/browser/device checks. The existing gallery adapters remain untouched: LiveAdapters mounts ThreeUI Gallery (rotation), PhotoStack, CodropsFrame and PhotoViewer. The gallery route keeps approved cover loading and its native viewer. Public Menu is retained at desktop for portal access. The owner explicitly requested a full viewport homepage, so the implementation uses 100svh minus the header rather than S2.2's 88svh/760px cap. GSAP cleanup uses a scoped context rather than globally killing unrelated tweens. Both choices need visual verification. See REDESIGN-CODEX-BACKLOG.md.
   - Inspected portal.mjs anchors after edits: drawShell (~263); loginView (~399); accountView (~412); publicEvents (~451); nativeEvents (~455); guestContactPanel (~496); guestView (~506); homeView (~589); publicFooter (~664); setupView (~1984); verificationView (~1996); galleryView (~2011); render (~2076). Line numbers may shift with final edits.
8. Rules check: no production deployment, spending, database migrations, new external hosts, new storage keys or intentional authorization/payment-rule changes. No claim of full R2/R3 compliance until exact-candidate checks are run.

STOP. Next proposed phase: member workspace (GO PHASE 4).
