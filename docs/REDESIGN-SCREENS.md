# BLOCK S — SCREENS
*(ChatGPT: save everything in this block, word for word, to `docs/REDESIGN-SCREENS.md`.)*

How to read this block: for every screen you get (1) who sees it, (2) the data it already has, (3) the blocks from top to bottom in the exact order, (4) the states. Use only the data that the existing view already loads. If a block needs data the view does not load, STOP and write `UNKNOWN`.

## S0. The app shell (every signed-in screen)

Replace the inside of `drawShell()`. Keep its logic for `workspaceHome`, `visibleTabs()`, `chooseWorkspace()`, `signOut()`. Only the DOM and CSS change.

**Desktop (≥ 1024px)**
- Left sidebar, 256px wide, fixed, background `--surface`, right border `--line`.
  - Top: emblem 36px + "AMORA" (`--font-head`, 22px) + "FOUNDATION" (`--t-12`, CAPS, `--ink-2`). Below it a chip with the workspace name ("Member", "Treasury", "Event staff", "Administration").
  - Then the nav groups (below). Group heading: CAPS `--t-12`, `--ink-2`, margin-top 24px.
  - Nav item: height 44px, radius 8px, icon 22px + label `--t-14` weight 600. Active item: background `--nav-active-bg`, text `--nav-active-fg`, and a 3px `--action` bar on the left edge. Keep `aria-current="page"`.
  - Bottom of the sidebar: "Help" and "Sign out" quiet buttons.
- Top bar, 64px high, sticky, background `--surface`, bottom border `--line`. From left to right: (empty space), workspace switcher (only if the person has more than one workspace; keep the existing `<select aria-label="Switch workspace">` logic), theme toggle, bell, avatar menu.

**Phone and tablet (< 1024px)**
- Top bar, 56px high: emblem 32px + "AMORA" on the left; bell and avatar menu on the right. The theme toggle, workspace switcher, Help and Sign out live inside the avatar menu.
- Bottom tab bar, 64px high + `env(safe-area-inset-bottom)`, background `--surface`, top border `--line`. Four destinations + "More". Each tab: icon 24px + label at **12px** (never smaller). Active: icon and label `--action` + 3px `--action` bar on top.
- "More" opens a `sheet`: a 2-column grid of tiles (icon + label), then the workspace switcher, Help and Sign out.
- The page content gets `padding-bottom: calc(64px + env(safe-area-inset-bottom) + 16px)`.
- Delete the JavaScript line that forces `display` with `!important` on the nav (around line 221 of `portal.mjs`). Use CSS classes only.
- Delete the old bottom-nav CSS in `live.css` line 73 (`.signed-in .live-nav{position:fixed ...}`) when you delete the old files in Phase 8.

**Nav map (the keys are the existing page keys; the visible labels are new)**

| Workspace | Group | Key → visible label |
|---|---|---|
| Member | Main | `Home` → Home · `Member events` → Events · `Tickets` → Tickets · `Giving` → Giving |
| Member | Me | `Membership` → Membership · `Certificates` → Certificates · `Tasks` → Tasks · `Updates` → Updates |
| Member | More | `Gallery` → Gallery · `Account` → Profile & settings |
| Member bottom bar | | Home, Events, Tickets, Giving, **More** (everything else) |
| Treasury | Main | `Treasurer` → Overview · `Payment queue` → Payment verification · `Finance history` → Payment history · `Ledger` → Ledger |
| Treasury | More | `Expenses` → Expenses · `Finance reports` → Reports · `Account` → Profile & settings |
| Treasury bottom bar | | Overview, Verify, History, Ledger, **More** |
| Event staff | Main | `Event staff` → Check-in · `Account` → Profile & settings |
| Event staff | | NO bottom bar (one main screen). Profile is in the avatar menu. |
| Admin | Main | `Admin` → Overview · `People` → People · `Events` → Events · `Manage gallery` → Gallery |
| Admin | More | `Admin giving` → Giving & expenses · `Communications` → Communications · `Guest inbox` → Guest message archive · `Recognition` → Recognition · `Settings` → Settings (owner only) · `Account` → Profile & settings |
| Admin bottom bar | | Overview, People, Events, Gallery, **More** |

Update `pageLabels` to match. Keep `#workspace-navigation` as the id of the nav element. Keep the class `admin-nav-drawer` on the container that holds the Admin "More" items.

Page transition: new page content fades in (D5). Scroll to top. Focus the `<h1>` (existing `focusPage()`).

## S1. Staying up to date by itself (the "it updates itself" rule)

Create `src/live/ui/live-refresh.mjs` that exports `startLiveRefresh(refreshFn, {every:20000})`.

1. Runs `refreshFn` every 20 seconds, but ONLY while `document.visibilityState === "visible"` and `navigator.onLine`.
2. Runs `refreshFn` right away on `visibilitychange` (when the tab becomes visible) and on the `online` event.
3. After 5 minutes with no click, key, or touch, slow down to every 60 seconds. Any interaction speeds it back up.
4. `refreshFn` re-reads the SAME queries the page already uses and updates only the data areas: stat cards, tables, lists, the bell badge. It must NOT re-draw forms, open dialogs, sheets, the person's typed text, or the scroll position.
5. If a request fails, do nothing visible. Try again next time. Show a quiet "Offline" chip in the top bar if `navigator.onLine` is false.
6. Stops on page change (use the existing `cleanups` array) and on sign-out.
7. Pages that use it: member `Home`, `Giving`, `Tickets`, `Updates`; treasurer `Treasurer`, `Payment queue`; staff `Event staff`; admin `Admin`.
8. When a refresh finds a CHANGE the member cares about, show a toast:
   - A proof changed to `verified`: "Your payment was verified." (action: "Open Giving")
   - A proof changed to `clarification`: "The treasurer has a question about your payment." (action: "Reply")
   - A proof changed to `rejected`: "Your payment was not approved." (action: "See why")
   - New tickets appeared: "Your tickets are ready." (action: "Open Tickets")
   Compare the new data to the old data held in memory. Show each toast once.
9. Bell badge: first open `supabase/migrations` and `grep -n "notifications"` to see the columns. If a `read_at` column exists, badge = count of rows where it is null. If NOT, badge = count of notifications with `created_at` newer than the timestamp in `localStorage["amora-updates-seen"]`, and opening the `Updates` page writes the current time to that key. Write which case you found in your report.

## S2. PUBLIC screens (not signed in)

### S2.1 Public shell
- Header 64px, background `--deep`, text `--on-deep`. Left: emblem 32px + "AMORA" (`--font-head`) + "FOUNDATION" (12px CAPS). From 1024px, centre links: Home, About, Get involved, Events, Gallery, Contact (same targets as today: `/`, `/#our-purpose`, `/#home-ways`, `/events`, `/gallery`, `/guest`). Right: theme toggle (44px) and a button "Member sign-in" (on phones the text is "Sign in"), background `--accent`, text `--on-accent`.
- On phones also a 44px "Menu" button that opens a `sheet` with the links above plus "Portal access": Member sign-in `/member`, Guest ticket lookup `/guest`, Administration `/admin`, Treasury `/treasurer`, Event staff `/staff`, Verify a document `/verify`, Help `/guide`.
- Footer (all public pages): background `--deep`. Brand, links (Events, Gallery, My tickets, Help), the "Portal access" `<details>`, then a bottom line "© {year} AMORA Foundation" and the link "Photo & design credits" `/credits`. The credit link MUST stay (the hero photo is CC BY-SA and needs it).

### S2.2 Public Home (`page === "Home"`, signed out) — cinematic
Keep ALL existing copy text from `homeView()`. Keep the data calls `getUpcoming()`, `announcements`, `campaigns` unchanged. New order and look:

1. **Hero**, full width, `min-height: min(88svh, 760px)`.
   - Background: the existing photo `/assets/dar-botanical-garden.webp`, `object-fit: cover; object-position: 56% 75%`, with `width` and `height` attributes and `fetchpriority="high"`.
   - Overlay ≥640px: `linear-gradient(90deg, rgba(9,18,12,.92) 0%, rgba(9,18,12,.70) 45%, rgba(9,18,12,.10) 100%)`. On phones: `linear-gradient(0deg, rgba(9,18,12,.92) 0%, rgba(9,18,12,.55) 60%, rgba(9,18,12,.25) 100%)`.
   - Text is always white (`#FFFFFF`) in both themes because it sits on a photo.
   - Content (max width 640px, left): kicker "A YOUTH-LED CHARITY" (12px CAPS), H1 "There’s a place for you here." in `--t-display`, intro paragraph (18px), buttons: **Explore events** (background `--accent`) and **Guest access** (outline, white border, white text). Under the buttons a text link "My tickets".
   - Bottom-right small caption "Dar es Salaam Botanical Gardens" (12px, on a dark chip).
2. **Mission** on `--bg`: kicker "OUR MISSION", H2 "Small acts make a difference.", the paragraph, link "See ways to take part". Two columns from 1024px (H2 left, text right with a 1px `--accent` line between). Phone: one column.
3. **How to get involved** (`id="home-ways"`): centred kicker "TAKE PART" + H2 "How to get involved". Four cards. Grid: 1 column on phones, 2 from 640px, 4 from 1024px. Each card: icon in a 56px rounded square (`--surface-2`), H3 (`--t-18`), one sentence, link. Same 4 cards and copy as today.
4. **Next event** (`id="home-events"`) on a `--deep` panel, radius 14px. Left: kicker "UPCOMING EVENT", H2 event name, description (3 lines max), 3 facts (date EAT, venue, price) as chips, button "Event details". Right (≥1024px only): the emblem as a faint watermark. States exactly as today: loading text, no events, error.
5. **Updates from AMORA** (only if announcements exist) and **Fundraising campaigns** (only if campaigns exist). Keep class `.amora-home-announcements`. Campaigns as a small list: name left, "Goal TZS 5,000,000" right.
6. Footer.

REMOVE: the 4-link "quick links" band (it repeats the header), and the faint emblem watermark in the mission band.
NO fake statistics. NO invented photos.

**Scroll animation with GSAP** (cinematic, but safe):
- `gsap` is already in `package.json` (3.15.1). Load it with a dynamic `import("gsap")` and `import("gsap/ScrollTrigger")` ONLY when the public Home renders. Never load it on any other page.
- Content must be visible by default (plain CSS). Only after GSAP has loaded, add the class `js-reveal` to the elements to animate, so a failed script never leaves the page blank.
- Hero H1: words slide up 24px and fade in, 0.6s each, stagger 0.06s. Hero photo: scale 1.08 → 1 over 1.6s.
- Hero photo parallax: only when `(hover: hover) and (pointer: fine)`; photo moves up to 8% while scrolling the hero. Not on touch devices.
- Sections 2–5: each block fades and rises 24px when it reaches 85% of the viewport (`ScrollTrigger`, `once: true`). Cards in a grid stagger by 0.08s.
- NO pinning. NO horizontal scroll sections. NO scroll-jacking.
- If `reducedMotion()` is true: do not load GSAP at all.
- On cleanup: `ScrollTrigger.getAll().forEach(t => t.kill())` and `gsap.killTweensOf("*")`. Use the existing `cleanups` array.

### S2.3 Public Events (`Public events`) and member Events (`Member events`)
Same layout for both.
- `pageHeader({eyebrow:"EVENTS", title:"Events", sub:"Find your next AMORA gathering."})`.
- Event cards grid: 1 column on phones, 2 from 640px, 3 from 1024px. **No sideways carousel. No coverflow. No tilted cards.**
- EventCard: a square date block 64×64 on `--deep` (day number 24px head font, month 12px CAPS); H3 event name (`--font-head`, 24px); venue line with a pin icon; price badge ("Free" → ok; "TZS 25,000" → neutral); description clamped to 3 lines; one button.
  - Signed out: button "Event details" (opens existing `eventDetails()` dialog).
  - Member: "Register" (free, when `intake` is open), or "Pay for this event" (paid, when `memberPayments` is open), else "Event details". Same logic as the existing code.
- Events with no `starts_at` go in a second group titled "Dates to be announced" below the first group. Their card has no date block, only a neutral badge "Date to be announced".
- The last item (member only): a card "Suggest an event" that opens the existing suggestion form (`eventSuggestion()`) inside a `sheet`.
- Empty state: title "No events yet", text "New gatherings will appear here. Check back soon."
- Stop calling `adapters.events` (the coverflow) from `memberEventSection()`. Do NOT delete the coverflow files.

### S2.4 Gallery
Open `galleryView()` and the files in `src/gallery` and `src/live/LiveAdapters.tsx`. List what they render. Then:
- Keep the ThreeUI / photo-stack components untouched.
- Restyle only the page around them: `pageHeader`, filter chips (event / category / year) as the `FilterBar`, album grid (1 / 2 / 3 columns, 4:3 covers, album title in `--font-head`, photo count in 12px), empty state "No photo albums yet".
- The photo viewer dialog keeps all its behaviour.

### S2.5 Guest (`Guest`)
Three cards stacked on phones, side by side from 1024px (cards 1+2 in one row, card 3 below, full width):
1. **Ask AMORA about an event.** Keep `guestContactPanel()` data and rules (call / WhatsApp only if `publicContact` is set; never show the M-Pesa number). Buttons 44px high. Keep the button text "Contact AMORA administration".
2. **Get your ticket or receipt** (`id="guest-status"`). ONE field: "AMORA ticket code" (password-type, 64 characters) + a "Paste" button (uses `navigator.clipboard.readText()` if available) + primary "Check status". Result area keeps class `.guest-result`. Show the result with `statusBadge`, receipt buttons (PDF/PNG) and the ticket preview + buttons (PDF/PNG), same as today.
3. **Want to become an AMORA member?** (`id="guest-apply"`). Exactly the same 3 questions (full name, why join, what can you give apart from money) + the optional ticket-code field. Short helper text under each. Button "Send membership request". Closed state keeps the existing messages.

### S2.6 Login (`Sign in`, every portal)
- Desktop ≥1024px: two columns. Left (`--deep`): emblem 64px, eyebrow "{Member|Administrator|Treasury|Event staff} portal", H1 "Welcome to AMORA." (`--t-display` smaller: 56px), line "For the youth. For the future.". Right: the form card, max width 440px, vertically centred.
- Phone: the left panel shrinks to a 160px header strip with the emblem and H1 at 32px. Form below.
- Fields: "AMORA membership ID" (`autocomplete=username`, `autocapitalize=characters`, `spellcheck=false`, placeholder `AMR-XXXXXXXXXXXX`), "Password" (`autocomplete=current-password`) with a 44px show/hide button INSIDE the field (keep the accessible name "Show password" / "Hide password").
- One primary full-width button "Sign in". Inline error under the form (keep the existing message). Under it: line "Use your issued AMORA ID and password. No email required." Then quiet links: "Need help?", "New here? Start guide", "Back to homepage".
- First sign-in forced password change (`accountView()` when `must_change_password`): a single centred card, title "Choose a new password", helper "You must set a private password before you continue.", fields exactly as the existing form, one button.

### S2.7 Verify, Guide, Credits, Setup
Apply: `pageHeader` + one centred card (max width 640px) for Verify and Setup. Guide and Credits: single column text, max width 720px, H2 in `--font-head`, steps as a numbered list with 32px number circles. Keep all existing text and logic.

## S3. MEMBER screens

### S3.1 Member Home (`Home`)
Data (already loaded by `homeView()`): `events` (`getUpcoming()`), `notifications`, `proofs`. ALSO load `own("payments")` — the same call `givingView()` already makes. Do not add any other query.
Order:
1. `pageHeader`: eyebrow "MEMBER WORKSPACE", title **`Welcome, {full_name}.`** (exact), sub "See what’s next, check your contributions, and save your event tickets.", a chip with `person.login_id`.
2. **Needs your attention** — only if something needs the member: proofs with `status === "clarification"` ("The treasurer has a question about your payment." + button "Reply" → `Giving`). If nothing: do not render this block.
3. **Stat row** (3 cards): "Verified giving" (money, big, kind ok, hint "Verified transfers only"), "This month" (money, hint "Verified in {Month YYYY}"), "Awaiting review" (number = pending payments + proofs with `submitted`, kind wait, hint "Only verified payments count"). Clicking any card opens `Giving`.
4. **Next event** card: the first upcoming event as a large EventCard (date block, name, venue, price, primary button per S2.3 rules). If none: emptyState "No upcoming events" + button "Suggest an event".
5. **More events**: up to 2 more EventCards, and a quiet link "All events".
6. **Latest updates**: up to 2 notifications as a simple list (title bold, message, time) + quiet link "All updates".
REMOVE: the 4 "Quick actions" tiles (they repeat the navigation), the "Giving status" card (replaced by the stat row), and the "Refresh / Help" buttons at the bottom (Help is in the avatar menu; refresh is automatic, see S1).
Keep `firstSteps()` (the onboarding panel) at position 2 if it returns something.

### S3.2 Giving (`Giving`)
Data: exactly what `givingView()` loads today.
Order:
1. `pageHeader`: eyebrow "GIVING", title "Giving", sub "Your verified contributions, payment status and receipts."; actions: primary **Submit contribution** (opens the sheet in S3.3), secondary **Download report (PDF)** (only if `verified.length`; same code as today).
   - If submissions are paused (`!paymentOpen`): the primary button is disabled and the text under it is "Submissions are paused." Show the existing paused explanation card (the 3 numbered steps) just under the header.
2. **Stat row** (3 cards): "Total verified" (money, big, ok), "This month" (money), "Awaiting review" (number, wait).
3. **Needs your reply** banner (only if `needsReply.length`): `--wait-bg` banner "Treasury needs more information on {n} payment(s)." + button "Open".
4. **Proof just submitted** panel (only for `recentSubmittedProof`): keep class `.proof-received`, Lottie `completion-check`, text "Proof submitted", "Receipt sent. Waiting for treasurer approval.", button "View submitted receipt".
5. **My submissions** (only if some proof is not `verified`): `dataTable`: Date | What for | Status (badge) | action. Actions: "View receipt" (`openPaymentEvidence`), and for `clarification` also "Reply" (opens a `confirmDialog` with a required textarea → `reply_payment_proof`, message "Reply sent to treasury."). Show a `stepper` (Submitted → Under review → Decision) in the row details on phones.
6. **Contribution history**: `dataTable` id `giving-history`. Columns: Date (paid_at) | What for (purpose) | Amount | Status. Filter: Status. Row actions for `verified` rows: "Receipt PDF" and "Receipt PNG" (use `adapters.document`, same arguments as today). For a `pending` row without proof and `paymentOpen`: action "Add receipt" (existing "Upload missing evidence" form inside a `sheet`). Totals row: "Verified total". **This removes the old separate "Receipts" section.**
7. **Giving by purpose**: a small `dataTable` (no search): Purpose | Transfers | Total. Built from the same `groups` map as today. Hide it if empty.
REMOVE: the "How to pay with M-Pesa" block from the page body. It moves into the sheet (S3.3). Keep the heading text "How to pay with M-Pesa" and "What happens next?" inside the sheet, because tests look for them.

### S3.3 Submit contribution sheet
A `sheet` titled "Submit a contribution" containing the existing form (`id="member-proof"`, keep `proof.noValidate = true`, keep the `api.submitProof` call and its FormData fields exactly). One scroll, three numbered blocks, one button.

**Block 1 — What are you paying for?**
- Radio cards (44px+ high): "General giving", then each event with `price_tzs > 0` ("Event: {name} · TZS {price}"), then each campaign ("Campaign: {name}"). Default = `paymentDestination` (the existing variable), else General.
- Only if an event is chosen, show "Who is coming?":
  - A line "You — ticket included" if `quote.includes_member`, else "You already have a ticket for this event.".
  - If `quote.guests_allowed` and no pending booking: a button "Add a guest". Each guest = one text input "Guest full name" (min 2, max 90 characters) with a "Remove" button. Max 10. No duplicate names. Internally build the same `names()` array and the same `party_guests` JSON the code builds today.
  - A big total line: `{seats} × TZS {price} = TZS {total}` (use `moneyNode` big). Use the same `partyAmount()` logic. Keep the container class `.event-party-fields` and its `[role=status]`.
- **There is NO amount input.** Members never type an amount.

**Block 2 — Pay with M-Pesa** (keep class `.proof-payment-instructions`)
- A card with rows: "Pay to" (recipient name), "Lipa na M-Pesa number" + a "Copy" button, "Amount" + "Copy" button (event total, or "Any amount you choose" for general/campaign), "Reference" only if the existing `paymentInstruction()` shows one. Use the data `paymentInstruction()` already uses (`destination`). Keep the numbered `.instruction-number` elements.
- Under it: "Check the name and the amount before you send."

**Block 3 — Add your screenshot**
- `fileDrop` (D6.13). Keep the validations in `evidenceFile()`.
- The old "optional receipt details" fields stay in the DOM as hidden inputs (`suggested_amount`, `suggested_reference`, `suggested_date`) filled by the existing OCR code (`receiptHints`). The member never sees them. (Update the test that clicks "Add receipt details (optional)" and log it.)

**Footer of the sheet:** primary button "Submit proof" (keep that exact text). Disabled until a file is chosen (and, for events, until the total is valid). Helper text above the button says what is missing: "Add your screenshot to continue." Show "Working…" while busy (existing `form()` does that).
On success: close the sheet, show toast "Receipt sent. Waiting for treasurer approval.", and re-render the page so item 4 and 5 of S3.2 appear.

### S3.4 Tickets (`Tickets`)
Data: as `ticketsView()` today.
1. `pageHeader`: title "Tickets", sub "Save one pass for every person attending. Share guest passes only with the named guests."
2. **Bookings in progress** (from `orders`): one card per order. Show the `stepper` with 3 steps: "Payment sent" → "Approved" → "Tickets sent". Current step by status: awaiting confirmation → step 1; `ready` → step 2; `clarification` → a `--wait-bg` note "Treasury needs more information. Open Giving." Text: event name, "{n} ticket(s) · TZS {total}".
3. **Ticket cards** grid (1 column phones, 2 from 1024px). Keep class `.cinema-ticket`. Card: left/top dark `--deep` strip with event name (`--font-head` 24px), date + venue; attendee name (bold) with badge "Guest" if `t.attendee`; status badge ("Ticket issued" info, "Admitted" neutral, "Revoked" bad); the QR in a white square (keep class `.live-qr`, canvas 288px, displayed at max 240px); notice "Keep this QR private. You will need it at the entrance."; buttons "Download PDF" and "Download PNG" side by side; a "More" `<details>` with "Unbranded QR", "Download unbranded ticket PNG" and "Show private ticket code" (keep that text).
4. Empty state: "No tickets yet" / "When Treasury approves an event payment, your tickets appear here."
5. When a refresh adds new tickets, show the toast from S1 and a green banner at the top "Your tickets are ready. Save each QR now." with the existing alert wording from `AGENTS.md`: "Your payment has been verified. Download and save your QR ticket now. You will need to present it at the event entrance. Keep your ticket private and do not share it with anyone else."

### S3.5 Membership (`Membership`)
- Guest-kind person (`person.kind === "guest"`): `pageHeader` "Become a member" + the same 3-question card as S2.5-3 and a list of past applications as a `dataTable` (Date | Status).
- Member: `pageHeader` "My membership". Then, in this order (the project rule: rewards come right under the card):
  1. The member card (keep the flip behaviour and `Flip card` button; `--deep` background, emblem, name in `--font-head`, "Member · {status}", ID in monospace-free `--t-14` with `letter-spacing:.06em`). Buttons "Save card PDF", "Save card PNG" below.
  2. **Rewards & achievements**: a grid of badge tiles (First giving, Giving streak, Consistent giver). Earned tile: icon in `--ok-bg`; locked tile: icon in `--surface-2`, label "Locked", opacity .7 but text contrast kept ≥ 4.5:1.
  3. **Certificate progress**: a progress bar (height 12px, radius pill, `--action` fill) with text "{months} of {target} qualifying months" and the existing hint line.
  4. **Earned certificates**: `dataTable` (Certificate | Date | actions "PDF" "PNG").
  5. **Leadership recognition** and **Gifts**: small cards/tables with the same data.
  6. The "Optional animated membership view" `<details>` stays at the bottom, unchanged.

### S3.6 Certificates, Updates, Tasks
- Certificates: `pageHeader` + `dataTable` (Certificate | Issued | actions PDF/PNG). Empty state "No certificates yet".
- Updates: `pageHeader` "Updates" + a list: each item has an unread dot (if unread per S1.9), title (bold), message, time ("2 h ago"). Opening the page updates `amora-updates-seen`. Keep the support-request form inside a `sheet` opened by the button "Contact support" (only when the existing code enables it) and keep the existing success messages ("Support request submitted.").
- Tasks: `pageHeader` + `dataTable` (Task | Due | Status). Use only the columns that exist; open `taskList()` and list them first.

### S3.7 Profile & settings (`Account`)
Three cards, each a closed accordion (`<details>`): "Profile", "Change your password", "Change your membership login ID" — exactly the existing forms (keep each form's fields). Above them a summary card: initials avatar 64px, full name (`--font-head`), member ID, role chips. Below: "Replay page tour" and "Sign out".

## S4. TREASURER screens (the most important flow)

Only users with the `treasurer` role. Data is what `treasurerView()` loads today: `proofs`, `payments`, `ledger`, `expenses`, `people`, `parties` (RPC `treasurer_event_parties`). Do not change those calls.

### S4.1 Overview (`Treasurer`)
1. `pageHeader`: eyebrow "TREASURY", title "Overview".
2. **Stat row** (4 cards): "To review" (= proofs with `status === "submitted"` + pending legacy payments; kind wait; click → `Payment queue`), "Ready to send" (= parties with `stage === "ready"`; kind info; click → `Payment queue`, tab Ready to send), "Waiting for member" (= proofs with `clarification`; kind wait), "Recorded ledger total" (money from `sum(ledger)`; hint "Ledger total, not a live bank balance.").
3. If "To review" + "Ready to send" > 0: a primary button "Review payments" → `Payment queue`.
4. **Latest payments**: `dataTable` with the 10 newest `payments`: Date | Payer | What for | Amount | Status. No search.

### S4.2 Payment verification (`Payment queue`) — approve in one click, send in one click

Layout from 1024px: **two panes**. Left pane 360px: the list. Right pane: the detail panel. Below 1024px: the list fills the screen; tapping an item opens the detail as a full-screen `sheet` with a "← Back" button.

**Top:** stat row (To review, Ready to send, Waiting for member) then `tabs`:
- **To review (n)** = proofs with `status === "submitted"`.
- **Ready to send (n)** = `parties` with `stage === "ready"`. (Approved event bookings whose tickets are not sent yet.)
- **Waiting for member (n)** = proofs with `status === "clarification"`.
- **Earlier submissions (n)** = legacy `payments` with `status === "pending"`. Show this tab ONLY if n > 0.
Default tab: "To review". If it is empty and "Ready to send" is not, open "Ready to send".

**List item** (44px+ tall): name (bold) · purpose · amount (expected total if event booking, else the receipt's suggested amount with the word "unverified" in 12px) · time ago · badges: "Possible duplicate" (bad), "Event booking" (info), "Yours" (neutral) when `p.person_id === person.id`. Class on each item: `.treasury-receipt-row` and `.proof-review-card`. Keyboard: ↑ / ↓ move the selection. There is NO keyboard shortcut for Approve.

**Detail panel — blocks from top to bottom**
1. Header: name (`--font-head` 24px), purpose, "Sent {time ago}".
2. If the item is an event booking: a **Booking** box: "{seats} ticket(s)", a list of people (the member, then each guest name), and the **expected total** in `moneyNode` big.
3. **Receipt**: the picture shown inline (fit to width, max height 60vh). Tap/click opens the existing full-size dialog. For a PDF: button "Open PDF in a new tab". Extract the loading code of `openPaymentEvidence()` into a function `loadEvidence(id)` and reuse it for both. Keep all its error texts.
4. **Check in M-Pesa** box. Intro line: "Find this payment in the AMORA M-Pesa records. Then check the details below."
   Four fields (2 × 2 grid ≥640px, one column on phones):
   - **Amount received (TZS)** — number. Prefill: for an event booking, the expected total, shown **read-only** with a lock icon and the text "Must match the booking total."; otherwise `suggested_amount_tzs` if present, else empty.
   - **M-Pesa reference** — text. Prefill `suggested_reference`.
   - **Date** — date input. Prefill `suggested_date`.
   - **Time (EAT)** — time input. Empty. Required. Helper text: "The time on the M-Pesa message."
   If other submissions have the same reference (the existing `duplicateMatches()` logic), show a `--bad-bg` banner above the fields: "This reference matches {n} other submission(s)." with the list inside a `<details>`. Do not block Approve (the database does that); show the server error if it refuses.
   If `!p.reference && !p.suggested_reference`: helper "Check the original receipt for the M-Pesa reference." (existing text).
   If `p.review_reason` or `p.member_reply` exist, show them in a quote box ("Your earlier question: …", "Member reply: …").
5. **One checkbox** (required): "I checked this payment in the M-Pesa records." This checkbox REPLACES the old browser pop-up. Keep the Rive/pack checkmark look if it is easy; otherwise a normal 24px checkbox with a 44px label area.
6. **Action bar** (sticky at the bottom of the panel; on phones sticky at the bottom of the screen above the safe area):
   - Primary **Approve** (full width on phones).
   - Secondary **Ask a question**.
   - Danger-quiet **Deny**.
   - Under Approve, a helper line shows what is missing, one item at a time: "Tick the box to continue." → "Add the time from the M-Pesa message." → "Enter the amount." → "Enter the reference." When nothing is missing the helper line is empty and Approve is enabled.

**What Approve does (exact)**
- Validate like today: amount is a whole number 1…1,000,000,000; reference 1–100 characters; date+time make a valid time (`new Date(date + "T" + time + "+03:00")`); for an event booking the amount must equal `party.expected_total` (keep the existing error text).
- Call `api.rpc("review_payment_proof", {p_id, p_amount, p_reference, p_paid_at})` with the SAME arguments as the current code. (Use `api.rpc` directly, not `action()`, so the whole page does not redraw and flash.)
- NO `window.confirm`. NO dialog. The checkbox is the confirmation.
- While waiting: Approve shows "Approving…" and is disabled.
- On success: refresh the data silently (S1 `refreshFn`) and swap the detail panel to the **Approved state** (next block). Keep the selection.

**Approved state — event booking**
- Lottie `completion-check` (use `statusArt("completion-check")`), title "Approved", text "{name}’s payment is verified. Send the {n} ticket(s) now."
- `stepper`: Payment sent ✓ — Approved ✓ — Tickets sent ○.
- Primary button **Send ticket** (visible text exactly "Send ticket"; `aria-label` "Send {n} ticket(s) to {name}"). Focus moves to it.
- Click → `api.rpc("send_member_event_tickets", {p_id: proof_id})`. NO dialog (the button already says who and how many; the server is safe to repeat and answers `already_sent`).
- On success: step 3 becomes ✓, text "Sent. {n} ticket(s) delivered to {name}.". If `already_sent` is true: "Tickets were already sent." After 1.5 seconds select the next item in "To review"; if none, show emptyState "All caught up" / "No payments are waiting for you."
- On failure: show the server message in a `role="alert"` banner inside the panel; keep the button as "Try again". The item stays in "Ready to send". Nothing is lost.
- The member side updates by itself (S1 and S3.4). The server already writes the notification "Your event tickets are ready".

**Approved state — general giving or campaign (no tickets)**
- Lottie `completion-check`, title "Approved", text "A receipt was issued to {name}.", primary button "Next payment".

**Ask a question** → expands an inline textarea "What do you need to know?" (1–1000 characters, counter) + button "Send question" → `respond_payment_proof` with `p_status:"clarification"`. Success: toast "Member notified." and move the item to "Waiting for member".
**Deny** → expands an inline textarea "Why are you denying this?" (required) + danger button "Send denial" → `respond_payment_proof` with `p_status:"rejected"`. Success: toast "Payment denied. Member notified."

**Your own payment** (`p.person_id === person.id`): hide Approve, Ask, Deny and Send. Show a `--info-bg` banner: "You can’t approve your own payment. Another treasurer must review it." (existing wording `You can’t approve your own payment.` must stay inside it.)

**Ready to send tab:** list items = parties with `stage === "ready"`. Detail panel = Booking box + the Approved-state block (stepper at step 2, primary "Send ticket"). Nothing else.

**Waiting for member tab:** detail = the receipt + the question that was sent + the member's reply if any + "Ask another question" and "Deny" (same inline forms) + Approve (same rules) if a reply came in.

**Earlier submissions tab (legacy `payments` pending):** list = those payments; detail = who, amount, reference, purpose + buttons "View payment proof" (`openPaymentEvidence`), **"Verify transfer"** (primary; uses `action("verify_payment", {p_id})` — keep this call; instead of `window.confirm`, require the same checkbox "I checked this payment in the M-Pesa records."), and "Reject" (inline required reason → `reject_payment`).

**Empty states:** To review: "Nothing to review" / "New payment receipts will appear here."; Ready to send: "No tickets waiting" / "Approved event payments appear here until you send the tickets."

### S4.3 Payment history (`Finance history`)
`pageHeader` "Payment history". Filters: search (payer, reference, purpose), Status, "What for" (event/purpose), From date, To date (use the existing EAT date logic from `filtersFor()`). `dataTable`: Date paid | Payer | What for | Reference | Amount | Status | action. Action for `verified` rows: "Reverse" → `confirmDialog({danger:true, title:"Record a reversal?", reasonLabel:"Reason for the audited reversal", confirmLabel:"Record reversal"})` then `reverse_verified_payment` (keep args and the message "Reversal recorded."). One dialog only (it replaces the old prompt + confirm). Totals row: "Verified total" (sum of verified in the filtered rows).

### S4.4 Ledger (`Ledger`)
Stat card "Recorded ledger total" (money, hint "Ledger total, not a live bank balance."). `dataTable`: Date | Entry (`kind`) | Amount | ID (last 8 characters, `title` attribute holds the full id). Filters: search, Entry type, From/To date. Totals row: "Net movement".

### S4.5 Expenses (`Expenses`)
Open the existing expenses code in `treasurerView()` / `Admin giving` first and list its fields. Then: `pageHeader` + primary "Propose an expense" (the existing form, in a `sheet`, same fields) + `dataTable` (Date | Title | Amount | Status | action). The independent-approval rule is enforced by the server: if the server refuses, show its message in a toast. Message "Expense sent for approval." stays.

### S4.6 Reports (`Finance reports`)
Same fields as today (Report type, Record, From, To) laid out in one FilterBar row. New: a button "Preview" shows the matching rows in a `dataTable` with a totals row BEFORE the download. Then primary "Download PDF" (the existing `reportDownload`, same columns, same 1,000-row limit and error text). Empty preview: "No records match these filters."

## S5. EVENT STAFF screen (`Event staff`)

Data: as `staffView()` today (`event_staff_assignments`, `events`, RPC `staff_scan`). Keep every rule: the check first calls `staff_scan` with `p_admit:false`; admission is a second, explicit action.
Layout (one screen, no scrolling needed on a 360×640 phone for the main action):
1. Header strip: event name (`--font-head` 24px). If the staff member has ONE assigned event, no dropdown. If more than one, a big `<select>` (accessible name "Event") at the top.
2. **Counters** (2 cards side by side, keep `.attendance-stat-list > div` and `.admitted-total`): "Admitted" (big number) and "Tickets issued" (big number), from the existing `attendancePanel()` data. A quiet button "Attendance" opens the existing attendance dialog (keep the name "Attendance").
3. **Scanner**: keep `.scanner-stage` and its `[role=status]`. Big square camera frame (full width, max 420px), a 56px primary button "Start camera" (keep that text), and under it a quiet "Scan a saved QR image" file button.
4. **Result panel** (appears under the scanner, full width, big): a colour block with an icon, a big word, the attendee name (`--font-head` 32px) and the event name.
   - `eligible` → `--info` block, word "Valid ticket", text "Check the name, then admit." and a primary 56px button **Admit** (existing `confirmAction("Confirm admission")` behaviour but with `confirmDialog` replaced by a direct tap; the check-in itself stays two-step: first `staff_scan(p_admit:false)`, then `p_admit:true` on the Admit tap).
   - `admitted` → `--ok` block "Admitted" (keep heading text "Admission confirmed").
   - already used → `--bad` block "Already admitted" (keep heading text).
   - wrong event → `--wait` block "Wrong event".
   - revoked / unpaid / invalid → `--bad` block with the existing `scanLabel()` words.
   Colour + icon + word, always.
5. **Manual entry**: a closed `<details>` "Enter a code by hand" containing the existing token input (keep name and the 36-character UUID check) and the button "Verify ticket" (keep that text).
6. Behaviour: after a scan, the result panel replaces the previous one. Any new scan clears the old result (`clearCheck()`). After "Admit" succeeds, wait 2 seconds, clear the result and restart the camera if it was running.
7. Empty (no assigned event): emptyState "No assigned events" / "Ask an administrator to assign you to a published event." (existing wording).

## S6. ADMIN screens (roles `admin` / `owner`)

Data: exactly what `adminView()` loads for each `page` today (it loads only what the current page needs — keep that).

### S6.1 Overview (`Admin`)
1. `pageHeader`: title "Administration", sub "Start here to see what needs your attention." Keep the class `.admin-start`.
2. **Needs attention** (keep the heading text): stat row with 3 clickable cards — "Membership applications" (n), "Support requests" (n), "Expenses to review" (n). Same jump behaviour as the existing `queue-link` code. If all are zero: one `--ok-bg` banner "Nothing needs review right now." (existing wording in `admin-clear-note`).
3. **Everyday tools** (keep the heading text and class `.admin-everyday`): 3 tiles (class `.workspace-tile`): People, Events, Gallery management. Tile = icon 28px, title `--t-18`, one sentence, arrow.
4. A `<details>` "More admin tools" with the other tiles (Communications, Giving & expenses, Recognition, Guest message archive, Settings for owners).

### S6.2 People (`People`)
Data today: `people`, `membership_applications`, `member_directory_roles` RPC.
1. `pageHeader`: title "People"; actions: primary **Add a person** (opens a `sheet`).
2. **Stat row** (computed from the loaded arrays, no new query): "Total people", "Members", "Guests", "Event staff", "Treasurers", "Suspended" (kind bad). Max 4 per row on desktop: use 3 + 3. Each card has the number big. Clicking a card sets the table filter.
3. **Membership applications** (only if any `pending`): `dataTable`: Date | Name | Why they want to join (clamp 2 lines, row expands to read all) | What they can give | action buttons "Approve & issue credentials" and "Reject". Keep the existing calls `api.issueAccount({action:"approve_guest"})` and `review_membership`. Confirmation = `confirmDialog` (replaces `window.confirm`). After approving, `showCredentials()` shows the new ID + password in a card with "Copy" buttons and the line "Give these credentials privately to the member."
4. **People directory**: `dataTable`. Columns: Name (bold) with the AMORA ID under it (`--t-12`) | Type (Member / Guest) | Duties (chips: Event staff, Treasurer, Administrator) | Status (badge) | actions menu. Search: name or ID. Filters: Type, Status, Duty. The actions menu (`<details class="row-menu">`) holds, with the same conditions as today: Reset ordinary account password, Suspend account, Activate account, Permanently delete unused account, and "Assign duties". Every action uses `confirmDialog`. Permanent deletion keeps its "type the ID to confirm" rule inside the dialog (an input that must equal `login_id` before Confirm is enabled) — this replaces `window.prompt`.
5. **Add a person sheet**: the existing form "Issue AMORA credentials". ONE text field "Full name" and the "Additional duties" checkboxes (Event staff, Treasurer, and Administrator for owners). One button "Generate membership ID & password". Nothing else.

### S6.3 Events (`Events`)
Open `eventEditor()` (around line 1261) and list every field it has. Then:
- `pageHeader` "Events" + primary "Create an event".
- `dataTable`: Event | Date | Venue | Price | Status | actions. Actions: "Edit", "Attendance", "Assign staff" (only those the existing code has).
- The editor opens in a `sheet` with the existing fields grouped under 3 headings: "Basics" (name, date, venue, description), "Tickets" (price, capacity, guests allowed), "Status" (publish / postpone / cancel buttons exactly as the existing code offers). Do not add or remove a field.
- Event suggestions from members: a second `dataTable` below ("Suggestions": Date | Idea | Member).

### S6.4 Giving & expenses (`Admin giving`), Communications, Guest message archive, Recognition, Settings, Gallery management
For each of these: open the existing code, list its data and forms, then apply these fixed recipes:
- A page = `pageHeader` + (optional `stat-row`) + sections. Section title `--t-18`.
- A list of records with 3 or more attributes → `dataTable`. With 1–2 attributes → a plain list (title bold + detail `--ink-2`).
- A form is NEVER open on the page. It opens in a `sheet` from a primary button in the `pageHeader` ("New announcement", "New poll", "Assign task", "Issue certificate", "Allocate gift", "Create album").
- Keep every field, label, rule, and message of each existing form. Group the fields under short headings if there are more than 5.
- Settings (owner only): each switch (payment destination, member submissions, guest intake, etc.) is a card with a title, one sentence saying what it does, a status badge (On/Off), and ONE button. A destructive or money-related switch uses `confirmDialog` with the existing wording.
- Guest message archive: read-only `dataTable` with a note "Replies are closed." (existing wording).
- Gallery management: keep all existing album/photo logic; restyle with `pageHeader` + album grid + the editor in a `sheet`. Keep the heading names "Create album" and the label "Upload photographs".

## S7. Forms — rules for EVERY form in the app

1. Ask only for what the server needs. List the form's fields first. If a value can be found by the app (name, ID, date, event, expected amount), prefill it; don't ask.
2. Prefer pickers and tap choices over typing: radio cards, selects, date/time pickers, steppers, file drops.
3. Label above input. Help text under it. Error under it with `aria-describedby`.
4. Input type and attributes: `inputmode="numeric"` for amounts, `autocomplete` on login and profile fields, `autocapitalize` where useful, `spellcheck="false"` for IDs and codes.
5. One primary button per form. Its label is a verb. While working it says "Working…" and is disabled.
6. If a button is disabled, a helper line next to it says why.
7. Server errors appear inline in the form (`.form-feedback`, `role="alert"`) AND as a toast. Never hide a server error.
8. Never clear what the person typed after an error.
9. Long forms (more than 5 fields) are split under short headings, not into steps.

## S8. Every screen: loading, empty, error, success

- Loading: `skeleton()` shaped like the page (S1.2 of D6.7). Never a bare "Loading…".
- Empty: `emptyState()` with a real sentence.
- Error: a card "We couldn’t load this page", the server message in `--ink-2`, buttons "Try again" and "Back to overview" (existing behaviour in `render()`).
- Success: toast (D6.8). For money and ticket actions also the Lottie `completion-check` where the spec says so.
