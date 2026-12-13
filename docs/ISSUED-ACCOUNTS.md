# Issued AMORA ID accounts and role URLs
Updated 13 December 2026.

## Deployed paths
Base: https://amora-foundation.amorafoundation-tz.workers.dev
/ (public home), /gallery, /members, /admin, /treasurer, /guest, /staff.
Deployment 71de94da-83e9-4947-a30f-1d38cfa00162, version 35c95f17-dcd0-4f8b-b02f-a2aa68bd7ed7 at 100% traffic according to Cloudflare.

The hosted lightweight portal has a new editorial home, separate login layouts, a desktop sidebar, mobile bottom navigation and improved responsive cards. The full React UI/animation build is still on the development branch and is not included in this direct deployment.

## Account model
No personal email address, Google login, email OTP or email recovery is requested by the application. Supabase Auth requires an email or phone identifier for its native password grant. Each issued ID is translated into a technical alias at accounts.amora.invalid (reserved, non-deliverable), not an actual mailbox. Keep the email/password Auth provider enabled for this internal mechanism. Disable public self-signup and unused social/phone providers in the Supabase Auth dashboard. The connected tool cannot modify or verify those dashboard settings. The server additionally prevents non-issued identities from creating portal profiles.

The MFA-protected issued-accounts Edge Function creates ordinary member and guest accounts. Only an owner can issue staff/administrator/treasurer roles and reset ordinary account credentials through this endpoint. Initial passwords are generated randomly, returned once to the authenticated issuer and never logged by the application. Share them privately. The recipient can change their password from Account; current-password verification uses a temporary Auth session, revoked before the authenticated update. Staff require TOTP MFA and actual database roles; choosing a URL does not confer permissions. Do not reset privileged staff or the owner through the ordinary reset form.

## First owner (required)
There are currently zero Auth users and zero linked people; no admin password exists. In the foundation's Supabase dashboard, go to Authentication > Users > Add user > Create new user. For the initial owner enter the synthetic identifier amr-owner0001@accounts.amora.invalid and choose a strong unique password privately; auto-confirm the user. Do not send an invitation or confirmation email. Then open SQL Editor and run supabase/manual/first-owner.sql once. Sign in at /admin using AMR-OWNER0001 and that password, enroll a TOTP authenticator and verify its code. The SQL is guarded against creating a second owner. It must not run automatically as a migration.

## Validation
The two issued-account database migrations are applied. Anonymous and authenticated database roles cannot directly execute account provisioning/reset RPCs; the service role can. Public intake remains disabled. Six mocked client checks passed: personal-email input rejected, ID translation, authenticated account issuance route, temporary-session logout during password change, original-session password update, and removal of email OTP/recovery methods. The three live JavaScript modules passed syntax checks. The Edge Function is deployed ACTIVE; actual privileged account creation, password changes, cross-role access, real browser layout and QR document generation remain to be tested with authorized accounts. External HTTP/browser retrieval was unavailable in this environment; deployment is confirmed by Cloudflare's control plane, not by a real external page-rendering test.

No production account was created; no additional paid services were activated. No personal or financial records should be collected until the first-owner setup, auth settings, full security testing and applicable data-protection obligations are completed. Removing email does not remove privacy obligations for names, payment evidence and attendance records.
