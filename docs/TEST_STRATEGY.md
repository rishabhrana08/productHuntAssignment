# Test Strategy — Product Hunt

## What the product is, from a risk point of view
Product Hunt is a launch and discovery platform. Its value depends on three things: people trust the rankings, makers can launch reliably on their day, and third-party developers can build on the API. When one of these breaks it hurts quickly and in public. A broken launch day or a manipulated leaderboard does more damage than a misaligned button.

## Priorities (highest first)

| # | Area | Why it matters | How I'd cover it |
|---|------|----------------|------------------|
| 1 | **Voting & ranking integrity** | The core product. If ranking order or vote counts are wrong or gameable, nothing else matters. | API checks on ordering and counts, web vs API consistency, abuse cases (duplicate votes, logged-out votes) in a staging env |
| 2 | **Auth, sessions & user data** | Accounts, OAuth tokens and maker/user PII. A leak is a legal and trust problem. | Auth-gating checks on every write action, token handling, error-message leakage, data exposure via API |
| 3 | **Public API contract** | External developers depend on schema, pagination and rate limits. Breaking changes break other people's products silently. | Schema/contract tests, pagination, error shape, rate-limit headers; run nightly against prod |
| 4 | **Discovery journeys** | Homepage, product page, search and leaderboard carry most traffic and SEO. | Small set of E2E smoke tests on desktop and mobile |
| 5 | **Launch flow (makers)** | High-stakes, time-boxed event (launch day starts 12:01am PT) with a traffic spike. | E2E in staging with seeded data, plus load testing around the daily reset |

Lower priority: marketing pages, visual polish, rarely used settings. Exploratory sessions cover these. I wouldn't automate them.

## Approach
- **Test pyramid, kept honest.** Most checks go at the API level because they're fast and stable. E2E covers only the journeys a user would notice first if they broke.
- **Production is read-only.** Against prod I only run read-only checks: no votes, posts or comments. Write flows (voting, launching, commenting) need a staging environment with seeded accounts and data. That's the first thing I'd ask the team for.
- **Exploratory testing every release,** time-boxed with charters (search edge cases, URL manipulation, auth boundaries, mobile). Findings feed new automated checks.
- **Security as part of normal testing,** not a separate phase: auth on every endpoint, error verbosity, rate limiting, query complexity limits, security headers.
- **Monitoring is part of quality.** The API suite runs nightly as a synthetic check, so changes on the provider side get caught before users report them.

## Environments & CI
- PRs: typecheck, API tests, E2E smoke. Blocking.
- Nightly: full suite against prod, with alerts on failure.
- Retries only in CI (max 2), and every flaky test gets a ticket. A retry hides a problem, it doesn't fix it.

## How I'd know it's working
Escaped defects per release, flaky-test rate (target under 2%), time from merge to test signal, and whether launch-day incidents trend down.

## Out of scope for this exercise
Write flows on production, load testing and authenticated user journeys. Each needs a test environment or permission I don't have. Doing them on the live site would be neither ethical nor representative.
