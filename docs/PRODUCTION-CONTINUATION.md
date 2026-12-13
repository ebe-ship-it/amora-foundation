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
