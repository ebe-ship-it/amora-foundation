# AMORA browser QA and repairs

## Setup and evidence

Use Node 24 (or another supported Node version), then install the lockfile:

```sh
npm ci
npm run qa:browser:install
npm run build:live
npm run qa:browser
npm run qa:mcp:smoke
```

Playwright Test and Chrome DevTools MCP are exact dev dependencies from the named upstream projects. Models are not installed as daemons: Codex discovers project-local agents when opened in this trusted checkout. See [Playwright's agents documentation](https://playwright.dev/docs/test-agents) and [Chrome DevTools MCP](https://github.com/ChromeDevTools/chrome-devtools-mcp). Open this repository in Codex, allow its project configuration if prompted, and call the explicit agents below. Codex usage limits can pause model-driven work without disabling CI.

- `playwright_test_planner`: start from `qa/specs/seed.spec.ts`; use real local browser interactions and save a structured plan to `qa/specs/plans`.
- `playwright_test_generator`: execute plan steps before adding tests under `qa/specs`.
- `playwright_test_healer`: fix bad selectors, fixture setup, or timing only. A correct failing assertion stays red; never use `test.skip`, `test.fixme`, expectation changes or added retries to hide a product defect.
- `amora_role_qa`, `amora_finance_qa`, `amora_responsive_qa`, and `amora_api_qa` are independent specialists; `amora_source_repair` works on a separate branch; `amora_verifier` independently repeats repair checks.
- `amora_chrome_devtools` is loaded from the repository-locked Node dependency, not fetched by `npx` on demand. It uses a disposable anonymous profile, allows only IPv4 loopback HTTP, disables arbitrary JS evaluation and file navigation, redacts sensitive headers, and disables usage statistics and extension tooling.

A browser and a suitable Linux runtime are required. Chrome DevTools MCP's URL allowlist needs Chrome 149+. If an approved system Chrome is unavailable, use the installed Playwright Chromium path:

```sh
export AMORA_QA_CHROME="$(node -e 'process.stdout.write(require("playwright").chromium.executablePath())')"
npm run qa:mcp:smoke
```

The browser sandbox is enabled for Playwright by default; use the explicit disposable-container flag only inside an OS-isolated runner with no real accounts or production secrets. The Chrome test follows the same rule. To add the Firefox/WebKit browser checks, install those browser engines and run with `AMORA_QA_CROSS_BROWSER=true`. An emulated camera is not a physical Android scan.

## What runs automatically

The AMORA release workflow runs for significant source/UX/test/schema/package/release changes to pull requests and designated integration branches. Default-branch nightly runs check the trusted `dot/amora-qa` baseline, resolving it to an exact checkout SHA and tree; keep that branch current through verified release/review. Significant direct pushes to supported branches use their event revision. GitHub-hosted checks use a disposable loopback Supabase, synthetic identities, test payments and test tickets. They have read-only repository permissions, no persisted Git checkout credential, no deploy step, and no production secrets or OIDC. Raw traces/screenshots are not uploaded by default. A failure blocks the release even if another job passes. Do not use a PR artifact for production unless its exact source revision has been independently verified.

A scheduled assistant review may inspect failed checks and open a small draft PR for a reproducible, non-security UX or correctness defect. It may not auto-merge, deploy, change financial/privileged behavior, make a production write, or weaken requirements. For other findings it files evidence for a person. Public production observation is read-only and distinct from synthetic staging. Periodic agent availability is not a substitute for automated CI.

## Repair handoff

Record environment (public read-only, isolated browser, fixture, or physical device), Git SHA/tree, role, route, browser/viewport/theme, expected vs actual behavior, safe reproduction path, and a screenshot or assertion without private details. A fresh verifier reruns the original scenario and nearby regressions. Classified no-fix failures stay visible. If a release is separately authorized, deploy only the actual tested revision and record the version and rollback plan. No provisioning, package purchase, live payment test, or production action is authorized by this document.
