# Exploratory Testing & Security Checklist

Time-box: about 2 hours total (30 min API, 90 min web). Note what you see as you go, with screenshots for anything odd.

## Ground rules (ethical bounds)
- Read-only on production. Don't vote, comment, post or follow anything you wouldn't do as a normal user.
- No automated scanners, fuzzers, brute forcing or high-volume requests. The probe script sends about 15 requests in total.
- Only use your own account and your own token. Never try to access other users' private data.
- If something looks like a real vulnerability, stop at proof of existence. Don't exploit it, and write it up as "would report via responsible disclosure".

---

## Part A — API (run `bun run probe`)
The script saves everything to `reports/probe-results.json`. For each item, this is what you're looking for:

| ID | Probe | Healthy result | Worth reporting if… |
|----|-------|----------------|---------------------|
| A1 | No token | 401 | data comes back |
| A2 | Introspection | Debatable for a public API | enabled. Low severity since docs are public, but mention it |
| A3 | Field suggestions | Off in prod ideally | "Did you mean…" leaks schema even if introspection is off |
| A4 | Malformed query | Short parse error | stack trace, file paths, framework names |
| A5–A7 | `first: 100 / 0 / -1` | Capped or validation error | 100+ items returned, 500 error, or negative value accepted silently |
| A8 | Deep nested query | Rejected by complexity limit | accepted, slow, or huge payload (DoS vector) |
| A9 | User/maker fields | Redacted or minimal | emails, real names or social handles exposed beyond what the website shows |
| A10 | Unknown slug | `post: null`, no error | 500 or an error that's inconsistent with other endpoints |
| A11 | Rate-limit headers | Present, numbers match docs | missing, or don't match the documented limits |
| A12 | Batching | Rejected or limited | accepted without limit (lets one request bypass rate limits) |
| A13 | Aliases | Counted in complexity | 10 aliases cost the same as 1 query |
| A14 | CORS | Not `*` with credentials | `allow-origin: https://example.com` reflected along with `allow-credentials: true` |
| A15–16 | Security headers | HSTS, nosniff, frame options/CSP | missing headers, or `server`/`x-powered-by` revealing versions |

Also compare docs vs reality by hand: pick 2–3 claims in https://api.producthunt.com/v2/docs (rate limits, field descriptions, deprecated fields) and check them.

**API vs web consistency:** pick one product. Compare `votesCount`/`commentsCount` from the API with what the product page shows, and note any difference and its size.

---

## Part B — Web app (manual, in your own browser)

**B1. Homepage & discovery**
- [ ] Does the page load without JS errors? (DevTools console)
- [ ] Any failed network requests (4xx/5xx) on load?
- [ ] Do vote counts on cards match the product page?
- [ ] Do images load, and do they have alt text?

**B2. Search**
- [ ] Empty search, spaces only
- [ ] Very long input (paste ~500 characters)
- [ ] Special characters: `' " < > & % \`
- [ ] Emoji and non-English text (e.g. Hindi)
- [ ] Typo tolerance: `notoin` → does Notion show up?
- [ ] Reflection check: search for `"><i>qa</i>`. If "qa" shows in italics, the input is rendered as HTML (reflected XSS risk). Stop there and note it.
- [ ] Does the URL `?q=` match what's shown? What happens on back/forward?

**B3. Product page**
- [ ] Old `/posts/<slug>` URL vs new `/products/<slug>`: does it redirect correctly?
- [ ] Unknown slug → proper 404 (not 200 with an empty page, not 500)
- [ ] "Visit website" link: goes through a `/r/` redirect? Check whether the destination can be changed to an arbitrary domain by editing the URL (open redirect). One manual try only.
- [ ] Share links and page title/meta are correct

**B4. Leaderboard URL manipulation**
- [ ] Future date, e.g. `/leaderboard/daily/2030/1/1`
- [ ] Invalid date: `/2024/2/30`, `/2024/13/1`, `/abc/1/1`
- [ ] Very old date: `/1999/1/1`
- Expected: 404 or a sensible empty state. A 500 or wrong data is a bug.

**B5. Logged-out gating**
- [ ] Upvote, comment, follow, "Submit/Launch": each should prompt sign-in and record nothing
- [ ] After signing in from the prompt, are you returned to the same page?

**B6. Account & session (your own account)**
- [ ] DevTools → Application → Cookies: are session cookies `HttpOnly`, `Secure`, `SameSite`?
- [ ] After logout, press Back: is private content still visible?
- [ ] OAuth apps page: is the token fully visible every time? Can you revoke or regenerate it, and does the old one stop working right away? (Check with `bun run probe` after regenerating.)

**B7. Mobile / responsive** (DevTools device mode, 375px)
- [ ] Horizontal scroll? Overlapping elements?
- [ ] Menu and search usable? Tap targets big enough?

**B8. Performance & accessibility quick pass**
- [ ] Lighthouse on the homepage: note the performance and accessibility scores
- [ ] Keyboard only: can you tab to search and to a product, with visible focus?

---

## What to send back
1. `reports/probe-results.json`
2. For each thing that looked off: area, what you did, what you expected, what happened, and a screenshot or URL if possible. Rough notes are fine. I'll turn them into proper reports in `FINDINGS.md`.
