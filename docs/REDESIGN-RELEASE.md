# AMORA redesign release

The live build combines the existing portal, bundled design assets and a same-origin Cloudflare Worker. The Worker sends requests to the existing Supabase project with its publishable key and the current user's access token. Role and row permissions remain in PostgreSQL and the existing Edge Functions. The Worker encrypts the access and refresh tokens in a host-only, HttpOnly cookie with a 12-hour maximum. Existing accounts retain their AMORA ID and password. Users with old tab sessions sign in again after deployment.

Member payment instructions require a destination confirmation by a foundation owner with an authenticator. Confirming a destination leaves submissions closed. Opening member submissions is a separate owner action. Guest intake has its own database switch. Receipt reading uses locally bundled OCR or PDF text extraction. Suggestions remain optional and separate from confirmed transaction records.

## Build and test

Use Node 24 and Python Playwright.

```sh
npm ci
npm run build:live
npm run package:cloudflare
node --test tests/worker_session_test.mjs
node tests/proof_first_regression.mjs
```

For an isolated Supabase test, set `AMORA_ALLOWED_ORIGIN=http://127.0.0.1:3000` in the ignored `supabase/functions/.env`. Start the local stack from the project root, save its status JSON with restricted local access, and pass that path as `AMORA_SUPABASE_STATUS` to `python tests/live_staging.py`. The script checks the loopback URLs before writing. It seeds a disposable stack and tests issued login, authenticator verification, private image upload, duplicate approval, cross-member proof isolation, ticket issuance, report downloads, QR fallback, and sign-out. The release-checks workflow starts its own stack.

`python tests/live_public_audit.py` checks the candidate's public and signed-out paths when `AMORA_BASE_URL` points at the preview. Pass a local axe-core file in `AMORA_AXE_PATH` and a screenshot output directory in `AMORA_SCREENSHOTS`. With the candidate running, `python tests/live_assets.py` tests document downloads, QR decoding, and browser OCR using synthetic data. These public and asset checks leave production data untouched.

## Release and rollback

1. Check that the candidate's version, migration and Edge Function changes have passed the release checks. Verify phone camera permission, rear-camera selection and check-in on a physical Android device. Confirm Cloudflare and Supabase usage fit their current free allowances.
2. Confirm both production intake switches are closed. Apply only the new additive migration and upload the three Edge Function revisions to the existing project. Keep the previous function sources available. The new proof function requires the additive migration.
3. Package the exact verified revision with `npm run package:cloudflare`. Run `npx --yes cf@1.1.0 deploy --prebuilt --dry-run --provision=false` to validate Worker modules and assets. Supply `SUPABASE_PUBLISHABLE_KEY` and a persistent 32-byte base64url `AMORA_SESSION_KEY` as encrypted Worker bindings through an access-controlled secrets file. The Worker uses the existing `amora-foundation` name and workers.dev endpoint.
4. Upload the version with Cloudflare's versions command after the gates pass. Inspect the version and its account before assigning it live traffic. Record the exact Git SHA and version ID. Smoke-test the public routes, signed-out portal entrances, and closed intake in production.
5. Preserve Worker version `f5dae17e-86ef-4018-a783-2eaf163edada` as the rollback target for this release. If a verification gate fails after promotion, restore its traffic assignment and the previous function versions as needed. Leave the additive migration in place. Preserve existing financial records, accounts, authentication identities and relationships throughout.

The old prototype is deliberately excluded from the production build. It remains in Git as a development reference for the original design pack.
