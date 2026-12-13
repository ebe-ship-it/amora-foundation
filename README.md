# AMORA Foundation — first development build

A functional local demonstration of the agreed platform, not the finished live website. All initial data are fictional. **Never use this build for real payments, names, or event admission.** The browser role picker is a demo switch, not authentication or a security boundary. No accounts have been created or connected; no money spent.

## Run
Open the included standalone `amora-preview.html` in a browser, or run `python -m http.server 8000` in this directory and open `http://localhost:8000`. If using Android Termux, `pkg install python`, extract the ZIP, `cd` to the extracted folder and run that command. No npm install, paid service, or remote assets are required. Browser storage persists demo data where permitted. The standalone preview does not have a service worker. The multi-file version includes a basic PWA manifest and static-shell cache; installation and real offline behavior have not been tested.

## Try the workflows
- Member: Home → upcoming events and final Suggest an event slide; Giving → submit a sample payment and download the sample pass; Membership → card, badges and giving streak progress.
- Treasurer: role picker → treasurer → pending queue → review sample guest payment → verify. Switch to guest → Giving to see the new verified balance and pass. Try a duplicate payment reference.
- Guest: Join → three questions. Admin: Applications → approve. Switch to converted member to see previous guest contributions still attached. The conversion is local simulation, not a verified identity claim.
- Staff: paste `DEMO-TICKET-AMINA-001` in the scanner with Garden Soirée selected. Confirm entry; try again to see duplicate refusal. Camera support uses browser BarcodeDetector and requires permission and HTTPS/localhost; hardware scanning is not tested.
- Admin: add/suspend sample people, manage events and campaigns, issue demo certificates, allocate gifts, review event suggestions, publish announcements, approve sample expenses and inspect audit records. Treasurer: record expenses, view ledger/export CSV. Profile → reset demo.

## Technical decisions / scope
The agreed React/Vite/TypeScript build and original animation integrations require external packages. npm DNS resolution failed in the build environment, so this first runnable iteration uses plain HTML, CSS and JavaScript, with original assets preserved and a locally bundled MIT QR generator. The CSS theme toggle is adapted from AbanoubMagdy1's pink-panda Uiverse source (see original license and credits). The welcome carousel is an accessible native scroll-snap fallback, not SmoothUI. Other carousel packages, Rive, dotLottie and Woven Cloth are not integrated yet. The card tilt and payment confetti are custom CSS effects. The requested Plus Jakarta Sans font is not bundled; a system sans stack is used. No actual AMORA photos are assumed or included in the interface. See `docs/UI-INTEGRATION.csv` for all 43 asset statuses and original licenses in `vendor`.

## Backend (not connected)
`supabase/001_core.sql` is a first schema/RLS/RPC draft for people, roles, events, campaigns, payments, contributions, ledger, receipts, tickets, applications, notifications and audit logs. It has not been executed against PostgreSQL or Supabase. It is NOT sufficient for a production rollout. It does not implement signup/activation, passwordless guest credentials, evidence uploads/private storage, email or MFA, role bootstrap or event-specific staff permissions, reversals, expenses, reward calculation or other full blueprint modules. No frontend calls this SQL yet. The demo stores only evidence filenames. The SQL and demo are separate layers, not a connected full-stack application.

Before real use: create Foundation-owned free Supabase project, GitHub organization and Cloudflare account; use fictional test data; test migrations and RLS with separate accounts; implement secure signup/guest token exchange, authorized admin roles, protected storage, full financial correction flows, event registration capacity, achievement issuance and notification jobs; connect API client; add transactional email, backups and compliance review. Do not paste secrets in chat, source files or frontend. Additional modules (voting, tasks, volunteering, anonymous feedback, gallery source integration, official certificate verification, invitations, account recovery, reconciliation, full reports, public landing page) remain pending.

## Budget
This local build uses zero paid services. Free-tier hosting/database/email quotas and domain availability must be confirmed before deployment. No permanent free custom domain is secured. Do not activate paid products without authorization. This is a first milestone, not a production guarantee.

## Tests
`tests/browser_test.py` runs the browser demo with an in-memory storage shim because the environment blocks direct URL navigation. See `docs/TEST-RESULTS.txt` for results. No live Supabase tests, real camera testing, cross-device testing, or PWA install test performed.
