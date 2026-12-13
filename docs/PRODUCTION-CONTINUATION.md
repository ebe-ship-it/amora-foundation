# Production continuation — 13 December 2026

## Verified database state

The connected AMORA Foundation Free Supabase project already contains an applied migration, 20261213111937 amora_production_baseline. This is newer than the saved Phase 2 frontend. Its exact source was recovered from the database migration history (57,348 characters, database-reported MD5 9473a5210320479431635a3ec9d71bc0) and committed under supabase/migrations. Do not reapply it to this project or separately execute 001_core.sql and 002_gallery.sql.

25 public tables; all have RLS enabled. Zero auth users, people and role assignments. Intake disabled. Two private storage buckets, amora-gallery and payment-evidence. No public bucket. The database advisor reports SECURITY DEFINER API warnings; the intentional wrappers must undergo individual authorization review before launch.

The two SQL checks in tests/backend_launch_smoke.sql were executed against the connected database on this date. Anonymous owner/treasurer access, receipt forgery verification, anonymous payment read/verify grants, invalid session acceptance and invalid-session admin/treasurer access all returned false. Own person returned null; visible payment and people counts returned zero. These are narrow smoke checks, not complete penetration tests; an empty table does not establish cross-user isolation.

## Frontend

Codex's newer codex/amora-production branch was not present on the remote. The continuation branch preserves the saved codex/amora-phase-2 work and the previously committed visible-component/mobile fixes.

A separate read-only live launch mode reads published events, campaigns and announcements through the project's public REST API. It never starts the role-switching demo, never substitutes fake records, and does not collect account or payment information. Local npm access failed DNS resolution, so the full Vite build and real browser integration remain untested here.

## Build and launch safeguards

Local preview: npm ci; npm run build; npm run preview. This is still a demo. Cloudflare Pages builds are blocked unless the live build mode is explicitly selected. Use npm run build:live with the two VITE_SUPABASE public variables and output directory dist, but only after testing this branch. The read-only launch page is NOT the finished production application. Never expose service_role or secret keys. Real registration must remain closed until genuine auth, MFA, two-account RLS tests, secure initial administrator setup, SMTP, full portal integration, privacy obligations and backups are complete.

Cloudflare authorization is not available through the current connection. No hosting project was created and no deployment took place. Do not purchase services. No additional Supabase project or paid resource was created.

## Subsequent live portal work and direct hosting — 13 December 2026

The branch now contains the actual Supabase REST/Auth client and live portal views under `src/live/`, wired into `src/LiveLaunch.ts`. It includes password and email-code login, TOTP MFA setup/challenge, member/guest records, membership approvals, payment evidence and treasurer review, event ticket verification/admission, admin event/campaign/announcement management, expenses, polls, tasks, support, gallery upload/publishing, rewards and certificate downloads. The React live entry adapts the original SmoothUI coverflow, membership/Woven Cloth, ThreeUI, Aceternity and Codrops views. A vector trace of the supplied emblem is in `public/assets/amora-emblem.svg`. QR exports use high error correction, a small emblem and an unbranded fallback.

Cloudflare Pages Git project creation returned error 8000011 (Git installation authorization). A direct Cloudflare Worker deployment succeeded instead: https://amora-foundation.amorafoundation-tz.workers.dev/. The account subdomain was created, and Worker `amora-foundation` was uploaded and enabled. Cloudflare reports deployment 2b8f7712-fdef-45ee-9567-b928dd6e695e with version bbab1e53-eea4-41f3-b8d6-be6104b76440 receiving 100% of traffic. This is a restricted rollout of the dependency-free live core, NOT the completed React application. The direct Worker serves only HTML, CSS, the native live API/portal/document modules, QR library and emblem; its entry locks new account and contribution intake. The full React animation integration remains on the branch and has not been built or deployed. No paid plan was enabled. Billing totals could not be read through the connected scope.

Verification: the live JS modules parsed successfully; nine mock-transport assertions passed covering public and authenticated requests, login route, MFA challenge/verify order, logout clearing, invalid config, denied operations and zero-row update reporting. Twelve Chromium/OpenCV sample QR decoding checks at 288 and 460 pixels passed using the original QR encoder and a small version of the supplied emblem; these are sample checks rather than exhaustive physical-device or final PDF scans. Earlier live SQL permission checks remain valid for the tested anonymous/nonexistent-session scenarios. The Worker deployment and public subdomain enablement are confirmed via Cloudflare's API; external HTTP/browser retrieval failed in this environment, so page rendering and actual auth/session flows remain unverified. No production account was created, no real records were entered, and public intake remains closed. Email templates/SMTP, initial verified owner provisioning, separate-account RLS/MFA testing, full npm build and browser tests, original UI integration in hosting, compliance review, complete achievement automation, reconciliation and backups remain release gates.
