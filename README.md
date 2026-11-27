# Spare QA Assignment — Product Hunt

Test strategy, exploratory findings and an automated test suite for [Product Hunt](https://www.producthunt.com) (web app + public GraphQL API).

- Part 1 — [Test strategy](docs/TEST_STRATEGY.md)
- Part 2 — [Findings](docs/FINDINGS.md) · [Exploratory checklist](docs/EXPLORATORY_CHECKLIST.md)
- Part 3 — Automated tests: `tests/api` (Bun) and `tests/e2e` (Playwright)

## Setup

Requirements: [Bun](https://bun.sh) 1.1+, and Node 20+ for the Playwright test runner.

```bash
bun install
bunx playwright install chromium
cp .env.example .env    # then add your PH_API_TOKEN
```

To get a token: https://www.producthunt.com/v2/oauth/applications → Add an application (any redirect URI works) → **Create Token** under *Developer Token*.

## Running the tests

| What | Command |
|------|---------|
| API tests | `bun run test:api` |
| E2E tests (headless) | `bun run test:e2e` |
| E2E headed, one worker | `bun run test:e2e:headed` |
| Open last E2E report | `bun run report:e2e` |
| Everything | `bun run test` (note: plain `bun test` would also pick up the Playwright specs, so use the script) |
| Type check | `bun run typecheck` |
| Exploratory API probes | `bun run probe` |

Without a token, only the two auth tests run and the rest are skipped. That's intentional, so the suite still works on forks and PRs without secrets.

### Reports, screenshots, logs

| Output | Where |
|--------|-------|
| E2E HTML report (screenshots, videos, traces on failure) | `reports/e2e-html/` |
| JUnit XML (for CI) | `reports/e2e-junit.xml`, `reports/api-junit.xml` |
| API request log (operation, status, duration, rate-limit budget; tokens masked) | `logs/run-<date>.log` |
| Raw Playwright artifacts | `test-results/` |

Set `LOG_LEVEL=debug` to also log variables and GraphQL errors, and `LOG_TO_CONSOLE=true` to see logs in the terminal.

## Project structure

```
src/
  config/env.ts            env loading and defaults
  utils/logger.ts          levelled file logger with token masking
  api/graphqlClient.ts     typed fetch-based GraphQL client with retries/timeouts
  api/queries.ts           GraphQL documents
  api/schemas.ts           zod schemas + TS types
  api/productHuntApi.ts    small typed wrapper used by tests
tests/
  api/                     Bun tests (8)
  e2e/
    fixtures.ts            page-object fixtures, tracker blocking, console error capture
    pages/                 page objects
    specs/                 Playwright specs (8)
scripts/probe.ts           read-only probes used for Part 2
docs/                      strategy, checklist, findings
.github/workflows/         CI
```

## What's covered

**API (8)**: no token → 401 · invalid token → 401 without leaking internals · posts list matches schema · `order: VOTES` is really sorted · post by slug matches list entry · cursor pagination has no overlap · unknown field gives a clean GraphQL error · rate-limit headers present and budget decreases

**E2E (8)**: homepage lists launches · mobile layout has no horizontal overflow · open product from homepage · unknown product → 404 · search finds a known product · search empty state · daily leaderboard lists products · logged-out upvote asks for sign-in

I picked these based on the priorities in the strategy: ranking correctness, auth boundaries, the API contract, then the main discovery journeys.

## Summary of findings

See [docs/FINDINGS.md](docs/FINDINGS.md) for full write-ups.

17 issues found (5 Medium, 12 Low). Main ones:

- F-01 (Medium, Bug): `/leaderboard/daily/2024/2/30` returns 200, shows "March 1, 2024" and a product list that isn't from that day
- F-02 (Medium, Bug): logged-out upvote increases the count in the UI and it stays that way after closing the sign-in modal
- F-03 (Medium, Security): no Content-Security-Policy header
- F-04 (Medium, A11y): sign-in modal has no `role="dialog"`/`aria-modal`, keyboard focus stays on the page behind it
- F-05 (Medium, A11y): on product pages the Upvote button comes after all comments in tab order

## Architecture decisions

- **Bun's built-in test runner for the API suite.** It's fast, has no extra dependency and supports JUnit output. Plain `fetch` was enough as the HTTP client. I didn't want a GraphQL client library hiding the raw status codes and headers I'm testing.
- **zod for contract checks.** Types alone don't validate a real response at runtime. The schema catches nulls, wrong types and bad dates, and its error tells you which field failed.
- **Retries in two places, for different reasons.** The API client retries only network errors, 429 and 5xx (with backoff, respecting `retry-after`). An assertion failure is never retried there. Playwright retries tests up to 2 times in CI only, and captures a trace on the first retry so a flake can be debugged instead of ignored.
- **No fixed waits.** E2E only uses web-first assertions and `expect.poll`. Where checking "count is 0" would pass too early, the test waits for the empty state first.
- **Locators.** Role- and text-based, plus `href` patterns for product links. Product Hunt uses generated class names, so CSS selectors would break on every deploy.
- **Production is read-only.** No test votes, posts or comments. The upvote test only checks that a logged-out click is blocked.
- **Being polite to a site we don't own.** 2 workers in CI, analytics/tracker requests blocked, and the probe script sends about 15 requests.
- **Tests are isolated.** No shared state or ordering between tests. Each API test builds its own data from live responses instead of hardcoding slugs that might disappear.
- **Bun + Playwright.** The Playwright runner is executed through `bunx` but runs on Node. Running it on the Bun runtime directly still has rough edges, so CI sets up both.

## Known limitations

- **Bot protection.** Product Hunt's site may serve a "verify you are human" challenge to headless browsers, especially from CI cloud IPs. When that happens the E2E test is **skipped with an annotation** rather than failed, since a challenge page says nothing about the product. I chose not to work around it with stealth plugins or fake user agents. In a real team I'd ask for an allowlisted test environment or a bypass token for CI.
- **Live data.** Tests run against production, so content changes daily. Assertions check structure and behaviour (sorted, non-empty, no overlap), never specific products, except "Notion" in search, which has been on the site for years.
- **No logged-in E2E flows.** These would need a dedicated test account and a non-production environment.

## What I'd do with more time

- Logged-in E2E flows (vote, comment, follow) against a staging environment with seeded accounts, using Playwright `storageState` so the UI login runs once
- Pull the GraphQL schema in CI and diff it, so breaking API changes get flagged automatically
- Generate TS types from the schema (graphql-codegen) instead of writing them by hand
- Visual regression on a few stable components, and accessibility checks with axe on key pages
- A small k6 load test around the 12:01am PT launch reset
- Flaky-test tracking: publish results to a dashboard and auto-open tickets for tests that pass only on retry
- Slack alert from the nightly run
