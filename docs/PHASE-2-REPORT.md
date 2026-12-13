# Amora Phase 2 verification report

The application continues Phase 1 commit `f27fca0`. The current React, TypeScript, Vite and Tailwind entry points support the new React views. The existing browser demo continues to own payment, ticket, membership application and administrative workflows. The dependency-free v0.1 reference remains available.

## Implemented

| Area | Running application |
| --- | --- |
| SmoothUI Coverflow | Member and guest Home use the vendored perspective and spring behavior, with admission, registration, linked approved album covers and the final event suggestion. The scroll-snap list remains the loading fallback. |
| ThreeUI Gallery | The original curved Three.js panels render an immersive photograph cylinder. Its runtime loads on request, pauses offscreen and offers pause/resume. The photo grid and viewer remain accessible under reduced motion or without WebGL. |
| Aceternity Photo Stack | Published event, charity and memories albums use the original layered image transitions with Amora captions and dates. |
| Codrops GSAP | Published albums link to dedicated recap or impact story routes. The isolated recap document runs the untouched Codrops module, stylesheet and WebGL preview transitions with pinned GSAP, ScrollTrigger, ScrollSmoother and SplitText. |
| Gallery | The Visitor demo role and member and guest navigation show published albums, featured photos, category/event/year filters, swipe and keyboard viewing, and permitted downloads. Admin management supports multi-upload, captions, ordering, cover selection, event linking, publish, unpublish and photo removal. |
| Membership | The card drags, springs back and flips. Separate PDF and PNG actions remain available. Awards and certificate reveals precede the leadership and gifts sections, with certificate progress immediately after rewards. |
| Woven Cloth | Membership opens the registered ThreeUI component and variant from the byte-verified sources. The six other imported HTML dependencies come from the publisher’s MIT package. The active sandbox loads local Three.js r160 and GSAP scripts; the build excludes the unrelated demo overlay asset and CDN requests. |
| Motion and controls | The original 15 dotLottie resources, six Rive artboards and 17 Uiverse controls are connected to application triggers. Submit and pending states have distinct motion. The verified animations run only on a verified receipt or after treasurer approval. The development showcase is at `/?showcase` on Vite. |

All source paths, credits, triggers and test notes are in [UI-INTEGRATION.csv](UI-INTEGRATION.csv). The [Rive runtime inspection](RIVE-ARTBOARDS.json) records the real artboards, typed inputs and view-model booleans. [Screenshots](screenshots/phase-2) use either fictional demo records, clearly labeled test fixtures or the publisher’s demonstration images.

## Verification

Run the production and development servers locally in separate terminals. The port flags below match the verification environment.

```sh
npm run build
npm run preview -- --host 0.0.0.0 --port 3000 --strictPort
npm run dev -- --host 127.0.0.1 --port 3001 --strictPort
```

With those servers running:

```sh
python tests/browser_test.py
AMORA_SCREENSHOTS=docs/screenshots/phase-2 python tests/phase2_browser_test.py
(cd vendor/carousel-source && sha256sum --quiet -c SHA256SUMS.txt)
(cd vendor/threeui-woven-cloth && sha256sum --quiet -c SHA256SUMS.txt)
npm audit
```

- The Vite production build and TypeScript check passed. The build retains the original Motion client-directive notices.
- The existing Chromium suite passed at 1440 × 960 and 390 × 844. Its 320px, reduced-motion, scroll-snap, standalone and offline-shell checks also passed.
- The Phase 2 suite exercised creation, validation and multi-upload, selecting and reordering a cover, draft visibility, approval, featured display, filters, photo download permissions, unpublishing and removal. It exercised the ThreeUI canvas and pause control, the Codrops scroll transform, the Aceternity stack, mobile photo swipe, card drag and flip, award and certificate reveals, PDF and PNG downloads, and the active Woven Cloth canvas.
- The development showcase passed. Chromium rendered all 15 dotLottie files, loaded and exercised all six Rive artboards, and mounted all 17 Uiverse controls. It checked the buttons and keyboard-operated inputs.
- Separate Chromium probes passed with WebGL disabled and with a simulated IndexedDB open failure. The first preserved the photo viewer, and the second displayed the original loading-error animation and retry control.
- Both SHA-256 manifests passed. The seven registered ThreeUI files were checked against the hashes from the integration brief. Four registered HTML files also matched decoded HTML from the publisher package byte-for-byte. The Phase 2 endpoint recheck returned a non-JSON response; the successfully retrieved bundle and pinned hashes remained available locally.
- The npm audit found zero vulnerabilities in the resolved lockfile.

## Remaining limits

- No approved Amora photo files or original development ZIP were provided in this workspace. The default gallery starts empty. Vendor examples are explicitly identified on the page and never appear as an Amora album.
- Gallery edits use browser-local IndexedDB. Supabase [gallery migration](../supabase/002_gallery.sql) prepares a private bucket, original-download permissions and MFA-gated admin policies. It still needs execution and role-level validation in a Supabase test project before any real photos are collected.
- Chromium used viewport and touch emulation and software WebGL. Physical Android devices, Safari, Firefox and live Supabase accounts were outside this verification.
- Payment, roles, membership, certificates and tickets remain fictional demo workflows. Added infrastructure cost is TZS 0.
