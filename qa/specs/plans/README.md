# AMORA Playwright plans

Start with `qa/specs/seed.spec.ts` and the verified/backlog register at `docs/AMORA-QA-COVERAGE.md`. For each proposed test record the role, synthetic fixture, exact interaction steps, expected visible outcome, what other roles are allowed to do, and cleanup. For signed-in flows extend the hosted disposable Supabase harness. Tests must not navigate to production or use real payments, credentials, or tickets.
