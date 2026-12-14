# AMORA redesign verification

Branch `redesign/ui-v2`. Candidate code commit `db347dacb11f111cbbfaf34333e373fb5f526a29`, tree `11d56548edfca9578f150da0e60b2a3ade32eabc`. Checkout started at `30e07bfa95809e169a60232bfdc1c8293556d528`. The redesign base is `e4a80dd`. The release gate remains open. The work used a local Worker preview and synthetic records. No deployment or production operation ran.

## Changes

- Installed `@fontsource-variable/fraunces@5.3.0` with an exact lockfile entry. The registry dates this version to July 19, 2026. The newer December releases were under 14 days old during verification. The compiled app loads only the Latin Fraunces file from its own origin. Chromium measured all ten Plus Jakarta Sans digits at 33.609375 px for a 56 px, weight 600 sample with tabular numerals enabled. Fraunces digits remain proportional in the display style as specified in D3.
- Replaced the legacy workspace section reveals with the 200 ms page entrance. The app gates this class on reduced motion and data-saving preferences. The homepage keeps the separately loaded GSAP animation and reserves enough image height for the fine-pointer parallax.
- Retained focus on gallery category controls and returned focus to a usable table filter after Clear. Gallery filtering uses existing category, year and title data.
- Removed inherited vertical whitespace from the member header. Restored 12 px mobile navigation labels and 44 px desktop public navigation targets. Moved the staff walkthrough after check-in controls so first-time staff can reach the scanner immediately.
- Put desktop workspace content beside the sidebar and stopped legacy global header styles from clipping the page heading. Returned focus to the selected receipt after closing the mobile Treasury sheet. Gave the guest conversation detail a named region.
- Added browser regressions for bundled homepage motion, gallery keyboard filters and table filter focus. Existing authorization, financial and test assertions are retained.

## Automated and browser evidence

| Check | Result |
| --- | --- |
| `npm ci`, `npm run build`, `npm run build:live`, `npm run package:cloudflare` | Build and package succeeded. Both build scripts include the TypeScript check. Vite reported third-party module directive and chunk-size warnings. |
| `node tests/proof_first_regression.mjs` | 126 fixture assertions passed. |
| `node --test tests/redesign-*.test.mjs tests/worker_session_test.mjs` | 20 tests passed across six files, including Worker session handling and the member, treasury, staff, admin and shared UI fixtures. |
| `npx --yes --package=workerd@1.20261208.1 -c 'node tests/workerd_proxy_test.mjs'` | Packaged Worker smoke passed. |
| `AMORA_QA_CHROME=/usr/bin/chromium AMORA_QA_DISPOSABLE_CONTAINER=true npm run qa:browser` | All 54 passed in desktop Chromium and Pixel 7 emulation. |
| `npm run qa:mcp:smoke` with the same browser variables | Playwright planner and Chrome DevTools smoke passed. |
| `npm run qa:browser -- qa/specs/redesign-treasury-browser.spec.ts` with the same browser variables | Two passes. Verified sidebar and toolbar clearance on desktop, mobile Back and keyboard return, exact synthetic receipt download bytes, and the independently checked amount/reference/time approval gate and resulting request. |
| `python tests/live_public_audit.py` with a loopback base URL and local axe-core 4.10.3 | 216 route/viewport/theme cases passed with a synthetic public event, including the landscape viewport and event dialog. Axe reported zero violations in its 390 px scans. The separate backend-unavailable run had 180 passes and 36 route failures on Events and Gallery. |
| `python amora-workspace-matrix.py` against the loopback Worker with intercepted Auth and records | 624 route/viewport/theme cases passed with zero axe violations in the 390 px scans. Covered member (160), staff (32), treasury (112), administrator (128), owner (160), restricted guest identity (16) and forced password screen (16). Checked 320, 360, 390, 430, 768, 1024 and 1440 px portrait or desktop plus 853×384 landscape. |
| `python tests/live_assets.py` with a loopback base URL | Chromium decoded a generated ticket PNG, generated a ticket PDF and a multi-page financial PDF, and extracted the amount, reference and date from a synthetic receipt using bundled OCR. |
| Compiled browser flow with intercepted synthetic responses | Four mobile and desktop scenarios passed. Checked receipt rejection, valid PNG, exact multipart evidence and named party, retry after a synthetic 503, the contribution PDF, QR image size rejection, bundled image decoding and explicit two-step admission. |
| Compiled member shell with intercepted synthetic responses | Four viewport/theme scenarios passed for offline and online chips, two theme changes, mobile More, avatar Escape and focus return, browser Back and Forward, and equal widths for `1,111` and `0,000` in a rendered Giving table. |
| Staff first-visit layout with intercepted synthetic responses | Start camera was fully within the 360×640 viewport in both themes. Check-in and Account rendered in both themes. |
| Compiled scanner emulating a Chromium camera | A synthetic Y4M video of a generated ticket verified automatically. Admit required a separate tap. The camera restarted and recognized the ticket again, Stop removed the video, and simulated permission denial left manual verification usable. The server results were intercepted. |
| Compiled gallery with synthetic album responses | Mobile and desktop loaded a cover, opened the viewer, advanced with Arrow Right and returned focus with Escape. Desktop mounted the bundled immersive gallery section and the recap iframe. |
| Reduced-motion and data-saving checks | Both runs rendered the homepage and skipped the homepage motion chunk and ScrollTrigger requests. |

The selected Cloud Chrome rendered the homepage photograph, heading and attribution. I opened Portal navigation, dismissed it with Escape and observed focus on the menu opener. The automated browser also exercised both themes with accessibility names and focus assertions. The screenshot bundle contains only synthetic data and public redesign assets.

Representative screenshots are under `docs/screenshots/redesign/phase-2/` through `phase-7/`. The evidence archive contains the full set of captured screenshots, QA output and the supplemental fixture scripts. The desktop matrix checks heading geometry against both the sidebar and toolbar in addition to document overflow, the active theme and JavaScript errors.

Source references for review are the [Latin font face](../src/live/ui/tokens.css#L1), [desktop shell grid](../src/live/ui/shell.css#L46), [receipt evidence validator](../src/live/portal.mjs#L180), [mobile Treasury focus return](../src/live/portal.mjs#L1605), [gallery category controls](../src/live/portal.mjs#L1970) and [staff admission gate](../src/live/ui/admission-gate.mjs#L3).

## Release blockers and limitations

- The repository's **disposable Supabase 3.6.0** startup failed to register PostgreSQL and Storage image layers because the managed Docker filesystem ran out of space. The registry also returned rate-limit errors. The loopback stack never became available, so `tests/live_staging.py` could not start. The GitHub workflow has read-only repository permissions and no deploy step, but manual dispatch hardcodes `dot/amora-qa`; it would test a different revision. No remote workflow ran.
- The browser and source fixtures do not verify real Supabase session issuance, initial password change or reset, RLS, private receipt upload/download and retry, account issue/delete or duty changes, payment approval and reversal persistence, report data export, scanner admission or concurrent approval/admission against the database. The bundled scanner accepted locally generated ticket images and emulated video in the fixture tests. Physical Android camera and device-specific permission and stream recovery remain open.
- Existing contracts omit a gallery event ID and task due date and do not load payer names on the Treasury overview. The notifications table has `read_at`; the bell counts NULL values from rows already loaded on Home and Updates. There is no permitted mark-read operation. There is no dedicated postponement action in the current editor. The supplied redesign documents reference a missing Block P. Existing walkthrough storage predates the redesign and is part of the staging acceptance checks.
- The comparison against the redesign base found no changes under `supabase/`, `deploy/` or `.github/` and no new authorization calls. Front-end fixture results cover presentation and the outgoing requests. Database permission enforcement still requires isolated staging.
