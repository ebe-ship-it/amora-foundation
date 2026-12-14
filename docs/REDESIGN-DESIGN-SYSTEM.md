# BLOCK D — DESIGN SYSTEM
*(ChatGPT: save everything in this block, word for word, to `docs/REDESIGN-DESIGN-SYSTEM.md`.)*

## D0. The look in one paragraph

Warm paper background. Forest-green actions. Big, calm numbers. Serif headings (Fraunces) that feel premium. Small plain text (Plus Jakarta Sans) that is easy to read on cheap phones. White cards with thin lines. No glass effects, no heavy gradients, no tilted 3D cards on data screens. Every list of records is a real table. Status is always a coloured badge with a word.

## D1. Colour tokens (copy exactly — every text pair already passes WCAG AA 4.5:1)

Put these in a new file `src/live/ui/tokens.css`.

```css
:root {
  color-scheme: light;
  --bg:#F5F3EC;  --surface:#FFFFFF;  --surface-2:#FAF8F2;
  --ink:#14231B; --ink-2:#4F6357;
  --line:#DDD8CB; --line-strong:#728378;
  --action:#17623F; --action-hover:#124F33; --on-action:#FFFFFF;
  --deep:#0F2E22;  --on-deep:#F5F3EC;
  --accent:#8B1927; --on-accent:#FFFFFF;
  --ok-fg:#14643F;   --ok-bg:#E3F2E8;
  --wait-fg:#7A4F00; --wait-bg:#FBF0D6;
  --bad-fg:#9B1F2E;  --bad-bg:#FBE4E6;
  --info-fg:#1F4E79; --info-bg:#E2EDF7;
  --nav-active-bg:#DCEBDD; --nav-active-fg:#0F2E22;
  --focus:#1A6B46;
  --shadow-1:0 1px 2px rgba(20,35,27,.06);
  --shadow-2:0 8px 24px rgba(20,35,27,.12);
}
html[data-theme="dark"] {
  color-scheme: dark;
  --bg:#0F1712;  --surface:#17221B;  --surface-2:#1D2A22;
  --ink:#EEF3EC; --ink-2:#A9BBAF;
  --line:#2D3D33; --line-strong:#6B8374;
  --action:#4CC48A; --action-hover:#6AD6A0; --on-action:#07140D;
  --deep:#0B1F16;  --on-deep:#EEF3EC;
  --accent:#FFA3AD; --on-accent:#3D0A12;
  --ok-fg:#7FE0AE;   --ok-bg:#1B3A2B;
  --wait-fg:#F2C566; --wait-bg:#3A2D0E;
  --bad-fg:#FFA3AD;  --bad-bg:#3D1A20;
  --info-fg:#9CC7F0; --info-bg:#16293B;
  --nav-active-bg:#24402F; --nav-active-fg:#EEF3EC;
  --focus:#7FE0AE;
  --shadow-1:none;
  --shadow-2:0 8px 24px rgba(0,0,0,.5);
}
```

Meaning of colours (use them like this and nowhere else):

| Token | Use for |
|---|---|
| `--action` | Main buttons, links, active icons, "verified" accents |
| `--ok-*` | Verified, approved, sent, admitted, active |
| `--wait-*` | Pending, submitted, under review, awaiting |
| `--bad-*` | Rejected, reversed, error, invalid, suspended |
| `--info-*` | Neutral information (e.g. "Ticket issued") |
| `--accent` (burgundy) | **Public homepage only**: the main call-to-action button |
| `--deep` | Dark panels (sidebar header, public feature panel, footer, membership card) |

Input borders use `--line-strong`. Card borders use `--line`.

## D2. Fonts

- Headings and BIG single numbers: **Fraunces** (variable serif). Package: `@fontsource-variable/fraunces`. CSS name: `"Fraunces Variable"`.
- Everything else (body, buttons, tables, forms, labels): **Plus Jakarta Sans** (already installed). CSS name: `"Plus Jakarta Sans Variable"`.
- Install rule: follow R2.13. Then open `node_modules/@fontsource-variable/fraunces/package.json`, read its `exports`, and import **only the Latin subset** CSS file. Do not import all alphabets.

```css
:root {
  --font-head: "Fraunces Variable", Georgia, "Times New Roman", serif;
  --font-ui:   "Plus Jakarta Sans Variable", system-ui, -apple-system, "Segoe UI", Roboto, sans-serif;
}
```

Type scale (use ONLY these sizes):

| Name | Size | Line height | Weight | Font | Used for |
|---|---|---|---|---|---|
| `--t-12` | 12px | 1.4 | 600 | UI | Badges, captions, small labels (CAPS labels get `letter-spacing:.08em`) |
| `--t-14` | 14px | 1.45 | 500 | UI | Table text, secondary text, buttons |
| `--t-16` | 16px | 1.5 | 400 | UI | Body, inputs |
| `--t-18` | 18px | 1.35 | 700 | UI | Card titles |
| `--t-24` | 24px | 1.2 | 600 | Head | Page title on phones, section titles |
| `--t-32` | 32px | 1.15 | 600 | Head | Page title ≥1024px |
| `--t-num` | `clamp(36px, 6vw, 56px)` | 1.05 | 600 | Head | One big number inside a StatCard |
| `--t-display` | `clamp(44px, 7vw, 96px)` | 1.0 | 600 | Head | Public homepage headline only |

- Headings: `letter-spacing:-0.02em`.
- **Inside tables, numbers use the UI font** with `font-variant-numeric: tabular-nums`. (Tabular means every digit has the same width, so numbers line up in a column.) After Phase 3, open a table in the browser. Check that "1,111" and "0,000" have equal width. If not, say so in the report.
- Minimum size anywhere = 12px. The old 6, 7, 8, 9, 10 and 11px text is forbidden.

## D3. Space, shape, size

- Spacing scale (px) — only these: `4, 8, 12, 16, 24, 32, 48, 64`. Tokens: `--s-1 … --s-8`.
- Radius: `--r-sm: 8px` (inputs, buttons, badges' inner), `--r-md: 14px` (cards, dialogs), `--r-pill: 999px` (badges, chips).
- Card: background `--surface`, border `1px solid var(--line)`, radius `--r-md`, padding `16px` on phones and `24px` from 640px up, shadow `--shadow-1`.
- Button height: 44px (small button: 36px but with 44px tap area through padding/margin). Radius `--r-sm`. Font `--t-14`, weight 700.
  - Primary: background `--action`, text `--on-action`. Hover: `--action-hover`.
  - Secondary: background `--surface`, border `1px solid var(--line-strong)`, text `--ink`.
  - Quiet: no border, no background, text `--action`.
  - Danger: background `--bad-bg`, text `--bad-fg`, border `1px solid var(--bad-fg)`.
  - Disabled: opacity .5, cursor not-allowed, AND a helper text under the button explaining why.
- **One primary button per screen area.** Never two green buttons side by side.
- Inputs: height 48px, font 16px, border `1px solid var(--line-strong)`, radius `--r-sm`, background `--surface`. Label sits ABOVE the input, `--t-14`, weight 700. Help text under it in `--ink-2`. Error text under it in `--bad-fg` with an icon, and `aria-describedby` pointing to it.
- Focus ring: `outline: 3px solid var(--focus); outline-offset: 2px;` on every interactive element (`:focus-visible`).
- Page container: `max-width: 1200px; margin-inline: auto; padding-inline: 16px` (24px from 1024px).
- z-index scale only: header 20, drawer/sidebar 30, dialog/sheet 40, toast 50.

## D4. Breakpoints — EXACTLY TWO

Mobile-first. Base styles are for phones.

```css
@media (min-width: 640px)  { /* tablet */ }
@media (min-width: 1024px) { /* desktop */ }
```

Plus only these other media queries: `(prefers-reduced-motion: reduce)`, `(prefers-color-scheme)` is NOT used (theme comes from `data-theme`), `print`, `(hover: hover) and (pointer: fine)`.
Any other `max-width` / `min-width` number is forbidden.
Test widths for screenshots: **320, 360, 390, 430, 768, 1024, 1440**.

## D5. Motion

- Hover/focus colour changes: 150ms ease-out.
- Dialog / sheet open: 220ms, slide + fade.
- Page content enters: opacity 0→1, translateY 8px→0, 200ms. Never delay content more than 200ms.
- A big number may count up once, max 600ms, only on the first load of a page.
- Respect `prefers-reduced-motion: reduce` AND `navigator.connection?.saveData === true` (the repo already has `reducedMotion()`). In those cases: no animation at all.
- No `backdrop-filter`, no blur, no large animated gradients (slow on cheap phones).
- Allowed decorative motion: only on the public homepage (see S-PUBLIC-HOME) and the Gallery page.
- Allowed meaningful motion on any page: the existing Lottie `completion-check` after a successful submit/approve/send.

## D6. Components (build these in `src/live/ui/ui.mjs` and `src/live/ui/components.css`)

All components are built with the `e()` helper. They never use `innerHTML`. Each component keeps ARIA labels.

### D6.1 `money(v)` and `moneyNode(v, {big})`
- `money(7500)` returns the string `"TZS 7,500"`. Format: `Intl.NumberFormat("en-TZ", {maximumFractionDigits:0})`, currency word FIRST, one normal space.
- **Replace the old `money()` in `portal.mjs` so it returns this new format everywhere.** (The old one put "TZS" last.)
- `moneyNode` returns `<span class="money"><span class="money-cur">TZS</span><span class="money-num">7,500</span></span>`.
  - `.money-cur`: `--t-14`, `--ink-2`, weight 700, margin-right 6px.
  - `.money-num`: normal size inside tables; `--t-num` + `--font-head` when `{big:true}`.
- A negative amount (reversal) shows `−TZS 5,000` in `--bad-fg`.

### D6.2 `statusBadge(kind, label)`
- `kind` is one of `ok, wait, bad, info, neutral`.
- DOM: `<span class="badge badge-ok"><svg aria-hidden/> Verified</span>`.
- Look: pill, height 24px, padding 0 10px, `--t-12`, weight 700, background `--ok-bg`, text `--ok-fg`. A 14px icon at the left. Icons: ok = check, wait = clock, bad = cross, info = dot, neutral = dot.
- Colour is NEVER the only signal. The word is always there.
- Status words (use exactly these):

| Raw value | Kind | Word |
|---|---|---|
| `verified` | ok | Verified |
| `pending` | wait | Pending |
| `submitted` | wait | Submitted |
| `submitted` + `review_started_at` | wait | Under review |
| `clarification` | wait | Reply needed (member view) / Waiting for member (treasurer view) |
| `uploading` | wait | Upload incomplete |
| `rejected` | bad | Rejected |
| `reversed` | bad | Reversed |
| `active` | ok | Active |
| `suspended` | bad | Suspended |
| ticket issued | info | Ticket issued |
| ticket used | neutral | Admitted |
| ticket revoked | bad | Revoked |

### D6.3 `statCard({label, value, hint, kind, icon, onClick})`
- A card. Top line: icon (20px) + label in `--t-14`, `--ink-2`, weight 700.
- Middle: the value. A number uses `--t-num` in `--font-head`. A money value uses `moneyNode(v,{big:true})`.
- Bottom: hint in `--t-12`, `--ink-2` (e.g. "Verified transfers only").
- `kind` colours the value: `ok` → `--ok-fg`, `wait` → `--wait-fg`, `bad` → `--bad-fg`, none → `--ink`.
- If `onClick` is given the whole card is a `<button>`-like link with hover border `--action` and an arrow icon.
- Grid for a row of stat cards (class `.stat-row`):
  - Below 640px: the first card full width, the other cards in 2 columns.
  - 640–1023px: 2 columns.
  - From 1024px: all cards in ONE row, equal width (max 4 cards per row; if there are 5, use 3 + 2 wrap).
  - Gap 16px.

### D6.4 `pageHeader({eyebrow, title, sub, actions})`
- Eyebrow: CAPS label `--t-12`, `--ink-2`. Title: `<h1>` `--t-24` on phones, `--t-32` from 1024px, `--font-head`. Sub: `--t-16`, `--ink-2`, max 60 characters wide.
- `actions`: buttons on the right from 640px; under the title on phones (full width, stacked, primary first).
- There is exactly ONE `<h1>` per page. `focusPage()` focuses it.

### D6.5 `dataTable(config)` — the most important component

Config:

```js
dataTable({
  id: "giving-history",
  caption: "Your contributions",              // visually hidden <caption>
  columns: [
    { key:"date",    label:"Date",     type:"date",   sort:true,  value:r=>r.paid_at },
    { key:"purpose", label:"What for", type:"text",   primary:true, value:r=>r.purpose },
    { key:"amount",  label:"Amount",   type:"money",  align:"right", sort:true, value:r=>r.amount_tzs },
    { key:"status",  label:"Status",   type:"status", value:r=>r.status, map:{ verified:["ok","Verified"], pending:["wait","Pending"] } }
  ],
  rows,                                       // array of records already loaded
  rowActions: r => [{label:"Receipt PDF", run:()=>{}}, {label:"Receipt PNG", run:()=>{}}],
  search: { placeholder:"Search", fields:["purpose","reference"] },   // shown only when rows.length > 10
  filters: [{ key:"status", label:"Status", options:[["all","All"],["verified","Verified"]] }],
  pageSize: 20,
  totals: { label:"Verified total", column:"amount", where:r=>r.status==="verified" },
  empty: { title:"No contributions yet", text:"Verified payments will appear here." },
  onRowClick: null
})
```

Desktop / tablet (≥ 640px) layout:
- A real `<table>` with `<caption class="sr-only">`, `<thead>`, `<tbody>`, `<th scope="col">`.
- Header row: background `--surface-2`, `--t-12` CAPS, `--ink-2`, sticky at the top of its scroll area.
- Row: min-height 56px, `border-bottom: 1px solid var(--line)`, hover background `--surface-2`. No zebra stripes.
- Cell padding: `12px 16px`. Text `--t-14`.
- Alignment: text and dates LEFT. Money RIGHT. Status LEFT. Actions RIGHT.
- Date cell: first line `5 Dec 2026`, second line time `14:32` in `--t-12 --ink-2`. If there is no time, one line only.
- Primary column text: weight 700, `--ink`, max 2 lines, then ellipsis.
- Sortable header = a `<button>` inside `<th>` with `aria-sort`.
- Row actions: 1 or 2 actions → small visible buttons. 3 or more → a `<details class="row-menu">` with a "⋯" summary labelled `Actions for {primary text}`.
- The wrapper has `overflow-x:auto` as a safety net. The page itself must never scroll sideways.

Phone layout (< 640px): **each row becomes a card.**
- Keep the table semantics: set `display:block` on table parts AND add `role="table"`, `role="rowgroup"`, `role="row"`, `role="columnheader"`, `role="cell"` so screen readers still read a table.
- Card (radius 14px, border `--line`, padding 16px, gap 8px, margin-bottom 12px):
  - Line 1: primary text (left, `--t-16`, weight 700) and the money value (right, same line).
  - Line 2: date (left, `--t-14 --ink-2`) and the status badge (right).
  - Other columns: label (`--t-12 --ink-2`) above value (`--t-14`).
  - Actions: at the bottom, full-width buttons, 44px high, side by side if 2.
- The table header row is hidden on phones. Sorting on phones is a `<select>` named "Sort by" above the list.

Common parts:
- **FilterBar** (above the table): search input (full width on phones, 280px on desktop) + one `<select>` per filter + a "Clear" quiet button when anything is active. A live count line: `Showing 20 of 134` (`role="status"`).
- **Pagination:** a "Show 20 more" secondary button under the table. No infinite scroll. No page numbers.
- **Totals row:** the last row of `<tbody>`, bold, background `--surface-2`, label in the primary column, sum in the money column. Sum with `BigInt`. It sums the filtered rows.
- **Empty state:** see D6.6.
- **Loading state:** 5 skeleton rows (D6.7).
- Build the DOM with `e()` only. Never `innerHTML`.

### D6.6 `emptyState({icon, title, text, action})`
- Centered. Icon 40px in `--ink-2`. Title `--t-18`. Text `--t-14 --ink-2`, max 40 characters wide per line. Optional ONE button.
- Never write a bare "No data". Always say what the list is for.

### D6.7 `skeleton(kind)`
- Kinds: `stat-row` (3 cards), `table` (5 rows), `detail`.
- Grey blocks `--line` with a slow shimmer (1.2s). With reduced motion: no shimmer.
- Replaces the old "Loading…" + 4 blocks in `render()`.

### D6.8 `toast(message, {kind, action})`
- One toast at a time. Bottom centre. On phones: `bottom: calc(64px + env(safe-area-inset-bottom) + 12px)` when the bottom bar exists, else `16px`.
- `ok` toasts disappear after 5 seconds and use `role="status"`. `bad` toasts stay until dismissed and use `role="alert"`.
- Optional action button (e.g. "Open Tickets").
- This replaces the old `status` notice paragraph for success messages. Keep the old `report()` function name and make it call the toast.

### D6.9 `confirmDialog({title, body, confirmLabel, danger, reasonLabel})`
- Uses the native `<dialog>` + `showModal()` (as `eventDetails` already does). Returns a Promise: `{confirmed:boolean, reason?:string}`.
- If `reasonLabel` is given, shows a required textarea (1–1000 characters) and disables Confirm until it has text.
- Restores focus to the opener on close.
- **This replaces ALL 14 uses of `window.confirm` and `window.prompt`** in `portal.mjs`. (Find them with `grep -n "window\.\(confirm\|prompt\)" src/live/portal.mjs`.)
- Exception: the treasurer "Approve" and "Send ticket" buttons use NO dialog (see S-TREASURER).

### D6.10 `sheet({title, content, footer})`
- A panel for longer forms. Desktop: slides in from the right, 480px wide. Phone: full screen, from the bottom. Has a sticky footer with the primary button. Close button top-right (44px).
- Built on `<dialog>`.

### D6.11 `stepper(steps, currentIndex)`
- Shows progress like: ● Submitted — ● Approved — ○ Tickets sent.
- Done step: filled circle with check, `--ok-fg`. Current step: ring with `--wait-fg`. Future step: empty circle `--line-strong`. A line joins the circles.
- Always a text label under each circle (`--t-12`).
- On phones it stays horizontal (3 steps max fit in 320px).

### D6.12 `tabs(items, activeKey)`
- A segmented control. Each tab: label + count badge. Height 44px. Active: `--surface` background, `--action` bottom border 3px, `--ink` text. Inactive: `--ink-2`.
- On phones: horizontally scrollable if needed, no wrapping.
- `role="tablist"`, `role="tab"`, `aria-selected`, arrow-key navigation.

### D6.13 `fileDrop({accept, maxBytes, onFile})`
- A big dashed box (min-height 140px). Text: "Tap to choose your M-Pesa screenshot". Under it: "PNG, JPEG, WebP or PDF. Up to 4 MB."
- After choosing: thumbnail (images) or a PDF icon, file name, size, a "Change" button. Reuse the checks in the existing `evidenceFile()` and `privateReceiptPreview()`.
- Keep the class `.receipt-file-preview` on the preview.

### D6.14 `avatarMenu`, `bellButton`, `themeToggle`
- Theme toggle: a 44px icon button (sun / moon) with `aria-label="Toggle light and dark appearance"` and `aria-pressed`. Keep storing in `amora-appearance`.
- Bell: 44px icon button. Shows a number badge when there are unread updates. Opens page `Updates`.
- Avatar: 44px circle with the person's initials. Opens a small menu: name, member ID, "Profile & settings", "Help", "Sign out".

## D7. Icons

- Use inline SVG, stroke 1.75, size 20px (24px for nav). The repo already has `navIcon()` and an `iconPaths` map. Reuse it. Add paths for new icons into the same map. Do NOT install an icon font. (`lucide-react` is installed but belongs to the demo — do not import React into the live portal.)

## D8. Content style (words)

- English. Short sentences. Simple words. A 12-year-old must understand every label.
- Buttons are verbs: "Approve", "Send ticket", "Submit proof", "Download PDF".
- No jargon on screen: say "receipt", not "proof artefact"; say "check", not "reconcile".
- Dates: `5 Dec 2026`. Times: 24-hour with `EAT` only where time zone matters (`14:32 EAT`). Time zone is always `Africa/Dar_es_Salaam`.
- Never show raw database words (`clarification`, `uuid`, `kind`). Use the status words in D6.2.

---

