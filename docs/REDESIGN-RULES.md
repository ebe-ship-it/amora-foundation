# BLOCK R — RULES
*(ChatGPT: save everything in this block, word for word, to `docs/REDESIGN-RULES.md`.)*

## R1. What this project is

- AMORA Foundation. A youth-led charity in Tanzania.
- Stack: Vite + TypeScript. Views are built with plain JavaScript DOM code in `src/live/portal.mjs`. Cloudflare Worker in `deploy/worker.mjs`. Supabase database.
- The site is **already live**. Real money records exist.
- Roles: public visitor, guest, member, event staff, treasurer, administrator, owner.
- **YOUR JOB: change how every screen LOOKS and how it is ARRANGED. Make it beautiful and very easy to use.**
- **YOUR JOB IS NOT: to change the database, the server rules, or any business rule.**

## R2. The 14 NEVER rules

1. NEVER edit anything inside `supabase/`, `deploy/`, `.github/`. NEVER add a table, column, RPC, migration, or Edge Function.
2. NEVER change an RPC name, its arguments, or any `api.rows(...)` / `all(...)` query (table, `select`, filters, order). Reuse the same data calls exactly.
3. NEVER put data into the page with `innerHTML`, `outerHTML`, `insertAdjacentHTML`, `document.write`, or `eval`. Use the existing `e(tag, text, class)` helper (it uses `textContent`). This blocks XSS.
4. NEVER add an external host: no CDN, no Google Fonts, no remote images, no remote scripts. The Content-Security-Policy is `default-src 'self'`. Fonts and libraries must be installed with npm and bundled.
5. NEVER use `localStorage` or `sessionStorage` except two keys: `amora-appearance` (already exists) and `amora-updates-seen` (a timestamp only).
6. NEVER remove or weaken a role check: `can()`, `admin()`, `inScope()`, `allowedTabs()`. NEVER show a page to a role that could not see it before.
7. NEVER break a business rule:
   - A treasurer cannot approve their own payment.
   - A screenshot alone never proves a payment. The treasurer must check the real M-Pesa record.
   - A ticket can be used once.
   - Guests are not members.
   - Money is whole TZS shillings. No decimals. Sums use `BigInt`.
8. NEVER invent content: no fake statistics, names, testimonials, phone numbers, photos, or numbers. If data is missing, show an empty state.
9. NEVER delete a test or an assertion to make it pass. If the page changed on purpose, update the test and write the reason in `docs/REDESIGN-TEST-CHANGES.md`.
10. NEVER remove accessibility: `aria-*` attributes, `focusPage()`, dialog focus return, skip link, reduced-motion handling.
11. NEVER change an existing success or error message string unless the screen spec says so.
12. NEVER deploy, spend money, use real data, or touch production. Work on branch `redesign/ui-v2`. Commit after each phase. No force-push.
13. NEVER write a package version from memory. Run `npm view <package> time --json`. Pick a version published at least 14 days ago. Install it with `npm install --save-exact`.
14. NEVER guess. See R4.

## R3. The 8 ALWAYS rules

1. ALWAYS read `docs/REDESIGN-RULES.md`, `docs/REDESIGN-DESIGN-SYSTEM.md`, and `docs/REDESIGN-SCREENS.md` at the start of every phase.
2. ALWAYS work mobile-first. The main users have cheap Android phones and slow internet.
3. ALWAYS support light theme AND dark theme on every screen.
4. ALWAYS use the colour tokens, font sizes, spacing and components from BLOCK D. Never type a raw colour (`#...`) in a component rule. Use `var(--token)`.
5. ALWAYS show a real state for: loading (skeleton), empty, error (with "Try again"), and success.
6. ALWAYS make every tap target at least 44 × 44 px.
7. ALWAYS keep text at 12 px or bigger. Inputs are 16 px.
8. ALWAYS finish a phase with the checks listed in that phase, then STOP and wait.

## R4. How to avoid guessing

- Before you use a function, a class, an RPC, a table or a column, run `grep -n` for it and read the line. Paste the file name and line number in your report.
- If something is not in the repo, do NOT invent it. Write `UNKNOWN: <what you need>` in your report and stop that task.
- If a spec in BLOCK S says "use only fields the existing form has", open the existing form and list its fields before you change it.
- If two rules conflict, the lower number in R2 wins. Then say so in the report.
- If you are not sure a thing still works, run it. Do not say "should work".

## R5. Report format (end every phase with exactly this)

```
PHASE N REPORT
1. Files changed: (list)
2. Files created: (list)
3. What now looks/works different: (5 lines max)
4. Checks run: (command → PASS/FAIL, one per line)
5. Tests I updated and why: (or "none")
6. Screenshots saved at: docs/screenshots/redesign/phase-N/ (list file names)
7. UNKNOWN items / things I did not do: (list, or "none")
8. Rules check: I did not break R2.1–R2.14: YES/NO
STOP. Waiting for: GO PHASE N+1
```

## R6. Things that already exist and must keep working

Page keys (the strings stored in `page`). **Do not rename these keys.** Only the visible label may change, through `pageLabels`:

`Home, Member events, Tickets, Giving, Membership, Certificates, Updates, Tasks, Gallery, Account, Event staff, Treasurer, Payment queue, Ledger, Finance history, Expenses, Finance reports, Admin, People, Events, Admin giving, Communications, Guest inbox, Recognition, Manage gallery, Settings, Guest, Public events, Verify, Guide, Credits, Setup, Sign in`

Class names and ids that tests look for. **Keep each one as an extra class or id on the new element:**

`.cinema-ticket  .live-qr  .admitted-total  .attendance-stat-list  .scanner-stage  .treasury-receipt-row  .proof-review-card  .proof-received  .proof-payment-instructions  .instruction-number  .receipt-file-preview  .guest-result  #guest-proof  #guest-apply  #workspace-navigation  .admin-start  .admin-everyday  .workspace-tile  .amora-home-announcements  .form-feedback  .event-party-fields  .dashboard-record-title  .announcement-admin  .live-line  .admin-nav-drawer`

Button / heading names that tests look for. **Keep the exact text unless the screen spec changes it:**

`Sign in · Sign out · Show password · Submit proof · Verify ticket · Start camera · Send ticket · View receipt · View payment proof · Verify transfer · Contact AMORA administration · Check status · Send membership request · Show me around · Download PDF · Toggle light and dark appearance · Welcome, {full_name}. · Needs attention · Everyday tools · Administration · How to pay with M-Pesa · What happens next? · Want to become an AMORA member?`

Existing helper functions in `portal.mjs` you must reuse and not rewrite: `e()`, `box()`, `section()`, `button()`, `form()`, `field()`, `opt()`, `own()`, `all()`, `sum()`, `date()`, `action()`, `report()`, `go()`, `render()`, `can()`, `admin()`, `openPaymentEvidence()`, `eventDetails()`, `showCredentials()`, `evidenceFile()`, `ticketPreview()`, `disclosure()`.

---

