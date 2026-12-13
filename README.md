# AMORA Foundation

AMORA Foundation has a public website and issued-account workspaces for members, administration, treasury, event staff, and IT. The live Vite build and Cloudflare Worker use Supabase Auth, PostgreSQL, and private Storage. Guest access uses private retrieval references.

[Live site](https://amora-foundation.amorafoundation-tz.workers.dev/) · [Release and staging notes](docs/REDESIGN-RELEASE.md)

The commands in the demo section below run the original prototype with fictional records. Use `npm run build:live` and `npm run preview:live` for the Worker-backed application.

## Run the prototype locally

Requires Node.js 20.19+ or 22.12+.

```sh
npm ci
npm run dev
```

Open the URL Vite prints. The original, dependency-free v0.1 prototype is also available as [amora-preview.html](amora-preview.html).

To check the built site and its offline shell:

```sh
npm run build
npm run preview -- --host 127.0.0.1 --port 3000 --strictPort
```

## Try the workflows

- **Home.** Browse upcoming events with the carousel controls, arrow keys or a swipe. Open an event to see its details. Use the final slide to submit a suggestion, then open **Admin → Suggestions** to review it.
- **Giving.** View lifetime and current-month verified totals and the pending total. Filter contribution history by status, open a verified receipt, export the full personal history as CSV, or save a sample event pass as PDF or PNG.
- **Treasurer.** Open a pending contribution and verify the sample guest payment. Switch to Guest and open Giving to see the updated verified total and pass. Submit another sample payment with an existing transaction reference to see how duplicates are handled.
- **Membership.** As a guest, answer the three questions under Join. Approve the application under Admin, then switch to Converted member. Previous contributions and passes stay attached to the same fictional person. Members can open the member card, rewards and giving streak.
- **Staff.** Select Garden Soirée, enter `DEMO-TICKET-AMINA-001`, and confirm entry. Checking the same code again returns “Ticket already used.” Camera scanning requires a secure context, a browser with BarcodeDetector and camera permission.
- **Profile.** Change appearance using the header switch, see the UI credits in Profile, or reset the sample workspace.

## Member portal milestone

Vite serves the existing workflows alongside a lazy React and TypeScript carousel adapted from the original SmoothUI source. The [light](docs/selected-reference-light.png) and [dark](docs/selected-reference-dark.png) references informed the header and sidebar, green verified totals and responsive Giving layout. The bundled Plus Jakarta Sans font and Lucide icons are served locally. The verified-receipt and empty-notification animations use the original dotLottie files. Reduced-motion mode uses a single static carousel card and static status icons. A scroll-snap list remains available if the carousel module fails to load.

[Desktop light Home](docs/screenshots/desktop-light-home.webp) · [Desktop dark Giving](docs/screenshots/desktop-dark-giving.webp) · [Mobile light Home](docs/screenshots/mobile-light-home.webp) · [Mobile dark Giving](docs/screenshots/mobile-dark-giving.webp)

[UI resource manifest](docs/UI-INTEGRATION.csv) · [Original asset credits](vendor/interaction-library/CREDITS.md) · [Verification and remaining scope](docs/TEST-RESULTS.txt)

## Tests

With the built preview running on port 3000, run:

```sh
npm run typecheck
python tests/browser_test.py
```

The browser harness requires Python Playwright and Chromium. Set `CHROMIUM` to the browser binary when it is installed outside `/usr/bin/chromium`. Set `AMORA_URL` to test a different local port.

## Prototype backend and budget

The demo is a local-only milestone with zero paid services. [The original SQL draft](supabase/001_core.sql) is a reference for the Supabase implementation. Real authentication, private file storage, transactional finance, authoritative ticket admission and database security tests are pending. The project still needs a privacy, compliance and security review before it collects any real data.

## Phase 2 gallery and motion

- Members, guests and the Visitor demo role can open **Gallery**. Browse only albums published on this browser, filter them by event, category or year, open the photo stack, and use the full-screen viewer. Approved cover photos also serve as Home event posters. A photo download is available only when the album editor enables it.
- **Admin → Gallery Management** creates and edits albums. Upload approved JPEG, PNG or WebP test photos, add captions, choose a cover, and confirm approval before publishing. The gallery stores albums and photos in IndexedDB. Published albums are visible to the Visitor role on the same browser and origin. Each browser has its own demo collection.
- **Gallery → Preview motion with vendor samples** shows the original rotating ThreeUI cylinder, Aceternity stack and Codrops scroll-driven recap using labeled ThreeUI publisher samples. Published albums use their own photos for the same components. Approved Amora photographs can be added through Gallery Management.
- **Membership** includes the interactive card, reward reveals, certificate progress, earned certificates, leadership recognition and gifts. The card and certificates have separate PDF and PNG actions.
- Open `/?showcase` on the Vite development server to inspect each animation and control individually. The production build excludes the showcase. [Resource-by-resource integration and tests](docs/UI-INTEGRATION.csv) · [Rive runtime inspection](docs/RIVE-ARTBOARDS.json)

[Phase 2 screenshots](docs/screenshots/phase-2) · [Phase 2 verification report](docs/PHASE-2-REPORT.md)

[Supabase gallery migration](supabase/002_gallery.sql) prepares a private image bucket, approval-aware read policies and MFA-protected administration. The demo uses browser storage. A connected client must add validated uploads, short-lived signed URLs and a tested deletion workflow before handling real photos.
