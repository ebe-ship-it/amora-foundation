# AMORA QA coverage register

Baseline: e88a022 / GitHub Actions run 49319346212. Its public matrix passed 234 browser cases across nine portrait/landscape widths and both themes; the authenticated suite uses fewer targeted widths. New browser smoke tests supplement rather than replace that matrix. A checked item does not imply that every button, device or role is covered.

| Role | Verified isolated baseline | Explicit backlog for next specialist pass |
|---|---|---|
| Public visitor | Core routes, real event modal, menu focus, theme, agreed width matrix | Slow/offline navigation recovery, broader axe and touch evidence |
| Guest | Contact fallback, legacy ticket lookup and downloads, membership application, retired conversation controls | Lost-reference guidance and approved-contact click paths (no actual call/message) |
| Member | Proof upload and retry, privacy, group booking, payment wait, tickets/PDF/PNG, support | Temporary credential issue/reset and first-password journey, full mobile workflows, poll/tasks/rewards/profile coverage |
| Treasury | Exact amount validation, proof privacy, send idempotence, reports, reversal | Approve/clarify/reject via actual UI, reused references across legitimate synthetic transfers, last-seat reconciliation, totals after reversal |
| Staff | Assigned-event selection, wrong/revoked/repeat handling, concurrent gate consistency, saved image and simulated camera | Physical Android rear camera, camera-denied manual fallback, offline recovery, admission PDF scope |
| Owner / admin | Password-confirmed settings, targeted attendance modal, authorized role checks and gallery publishing | Dedicated non-owner admin, actual assignment and revocation UI, audit history, other queues |
| IT | Restricted IT workspace heading | Isolated IT-only task completion, support and navigation |
| Gallery manager | Draft, upload, approval and public carousel | Captions, covers, filters, unpublish/removal, slow uploads |

When planning a scenario, specify role, fixture, starting route, expected visible behavior, permissions, state impact and cleanup. Use only legal ordinary actions in synthetic staging. Do not enumerate exploit paths or connect real accounts. Record unverified checks as such rather than silently skipping them.
