# AMORA proof-first release — 13 December 2026

## Scope
Based on the previous hosted finance release, not main's demo. The member payment journey now needs a purpose and a screenshot/PDF only. Transaction amount, reference and date are entered by an authorized treasury reviewer after independent confirmation. Pending proofs do not enter financial totals. A server-computed SHA-256 fingerprint prevents duplicate proofs within the new workflow; the existing unique transaction-reference index also prevents duplicate confirmed transactions. Clarifications are delivered to the member, who can reply without re-uploading. Approval uses the existing atomic contribution, ledger, receipt, reward and eligible event-ticket operations.

Member Home includes recent updates and pending-proof status. Added contextual help, replayable introduction, inline form errors, progress labels, refresh actions, improved public copy and responsive three-step payment/review layouts. Reused the supplied completion-check animation for receipt acknowledgement, not for unverified payment success. Woven Cloth is absent from the hosted build.

## Research
Nielsen Norman Group usability heuristics and progressive disclosure: https://www.nngroup.com/articles/ten-usability-heuristics/ and https://www.nngroup.com/articles/progressive-disclosure/
GOV.UK file-upload/error guidance: https://design-system.service.gov.uk/components/file-upload/ and https://design-system.service.gov.uk/components/error-message/
WCAG 2.2 target sizes: https://www.w3.org/WAI/WCAG22/Understanding/target-size-minimum
Supabase storage RLS: https://supabase.com/docs/guides/storage/security/access-control

## Checks
- 96 actual portal-source assertions using a mock DOM and API, reproducible with node tests/proof_first_regression.mjs.
- 24 Chromium checks on reconstructed before/after payment markup and selected styles at 320, 360, 390, 768, landscape 853 and desktop 1440 px in both themes. These are not live screenshots.
- 12 database transaction assertions for gated intake, reservation, retry idempotency, duplicate evidence, missing evidence, authorization, verification, ledger/receipt linking and self-approval prevention.
- 7 database transaction assertions for clarification reply, event ticket issuance, notification, staff assignment, check-in and duplicate scan rejection.
- Database transaction tests used simulated JWT claims for existing valid sessions and temporary storage metadata, and rolled back. They did not transfer actual money or upload actual evidence.
- RLS enabled on payment_proofs; anon cannot approve; authenticated users cannot directly reserve or insert proof rows or read fingerprints.
- Both intake switches remain closed. No test payments or proofs remain.

## Deployment / rollback
Cloudflare version f5dae17e-86ef-4018-a783-2eaf163edada, 100% traffic, revision proof-first-7b6a8ed9e529. Previous Worker version 249ca884-fca3-4e8e-ba48-43ebfbfda8fe retained for rollback; new schema is additive. Edge Function member-proof version 1 uses its own authenticated session check.

## Remaining gates
Do not treat this as full production certification. Container DNS blocked the live site; complete real browser, authenticated upload, phone camera, session/back navigation and accessibility/performance audits are outstanding. OCR not implemented; treasury enters confirmed details. Original React carousel/runtimes not fully deployed, animation playback not verified on real phones. Existing legacy payment RPC remains for compatibility; fingerprints apply to the new proof path. Pending-upload cleanup/retention needs review. The supplied M-Pesa destination has not been independently confirmed. Owner must authorize destination and open member payments with MFA. Guest intake stays closed. No paid service added.
