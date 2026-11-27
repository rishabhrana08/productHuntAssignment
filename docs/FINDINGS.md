# Findings — Exploratory Testing & Security Assessment

**Tested:** 27 Nov 2026, production (www.producthunt.com, api.producthunt.com/v2), Chromium 159 (via Playwright, headed), desktop 1366x860 and mobile 375x740, logged out.
**Scope & limits:** read-only on production. No votes, comments, follows, submissions or sign-ups. No scanners or fuzzing. Two direct API calls for the 401 check, everything else through the browser.

Only issues I could reproduce at least twice are listed below. Things I looked at but couldn't confirm are under "Not tested / follow-ups".

## Severity scale
- **Critical** — security issue with real user impact, or a core flow broken for everyone
- **High** — core flow broken for some users, or data shown incorrectly (e.g. vote counts)
- **Medium** — functional bug with a workaround, or a security hardening gap
- **Low** — cosmetic or minor inconsistency, docs mismatch

## Summary

| ID | Title | Area | Severity | Type |
|----|-------|------|----------|------|
| F-01 | Invalid leaderboard dates return 200 with wrong heading and wrong product list | Leaderboard | Medium | Bug |
| F-02 | Logged-out upvote increments the count and it stays incremented | Voting | Medium | Bug |
| F-03 | No Content-Security-Policy header | Security headers | Medium | Security |
| F-04 | Sign-in modal not announced as a dialog, focus stays on the page behind | Auth gate | Medium | A11y |
| F-05 | Product page Upvote button only reachable after all comments when tabbing | Product page | Medium | A11y |
| F-06 | Search input not updated on browser Back | Search | Low | Bug |
| F-07 | Search results are buttons, not links | Search | Low | Bug |
| F-08 | Spaces-only / symbols-only search returns random products | Search | Low | Inconsistency |
| F-09 | No h1 on search page, leaderboard skips h2 | Search / Leaderboard | Low | A11y |
| F-10 | React error #418 (hydration mismatch) in console | Frontend | Low | Bug |
| F-11 | Live product only reachable under a "-deleted-" slug | Product page | Low | Inconsistency |
| F-12 | API 401 errors have no `message` field | API | Low | Inconsistency |
| F-13 | HSTS max-age too short for `preload` | Security headers | Low | Security |
| F-14 | csrf_token and other cookies missing Secure flag | Cookies | Low | Security |
| F-15 | Small tap targets on mobile | Mobile | Low | A11y |
| F-16 | 404 pages use different titles/robots depending on route | Routing | Low | Inconsistency |
| F-17 | No skip link, vote buttons announced as just a number | Homepage | Low | A11y |

---

## F-01: Invalid leaderboard dates return 200 with wrong heading and wrong product list

**Area:** Leaderboard
**Severity:** Medium
**Environment:** prod, Chromium 159, desktop

**Steps to reproduce**
1. Open https://www.producthunt.com/leaderboard/daily/2024/2/30
2. Open https://www.producthunt.com/leaderboard/daily/2024/3/1 and compare.
3. Also try `/leaderboard/daily/2024/13/1` and `/leaderboard/weekly/2026/99`.

**Expected:** 404 (same as `/leaderboard/daily/abc/1/1`), or redirect to a valid date.
**Actual:** All return 200.
- 2024/2/30: heading says "March 1, 2024", day picker has 30 selected and shows a 31st, sidebar has February selected. The products listed (Wordware, Startup Stash, Slack, Wispr Flow) are all numbered "1." and are not the March 1 list (that one starts with Build The Keyword, Founder Reports, Romo AI).
- 2024/13/1: heading "January 1, 2025", same list.
- weekly/2026/99: heading "Week of November 15, 2027", same list. A future daily date shows the "come back later" message, so the weekly route is missing that check.
- Canonical points to the invalid URL and there's no noindex.

**Evidence:** `evidence/F-01-leaderboard-feb-30.png`, `evidence/F-01-leaderboard-week-99.png`

**Impact & suggested fix:** Wrong data shown under a real date, and these URLs can get indexed. Validate the date params on the server and 404 (or redirect) when they're out of range.

---

## F-02: Logged-out upvote increments the count and it stays incremented

**Area:** Voting
**Severity:** Medium
**Environment:** prod, Chromium 159, desktop, logged out

**Steps to reproduce**
1. Logged out, open https://www.producthunt.com/ and note the vote count on the 2nd product (was 157).
2. Click the upvote button. Sign-up modal opens.
3. Close the modal without signing in.

**Expected:** Count stays 157.
**Actual:** Count shows 158 as soon as the modal opens and stays 158 after closing. Reload shows 157 again. Clicking again drops it back to 157. On the product page the button changes to "Upvoted • 159 points". I watched the network tab and no vote request is sent, so nothing is saved, it's only the UI.

**Evidence:** `evidence/F-02-upvote-logged-out-modal.png`, `evidence/F-02-upvote-count-after-close.png`

**Impact & suggested fix:** User thinks the vote counted and may not sign up. Don't apply the optimistic update when there's no session, or revert it when the sign-in modal is shown.

---

## F-03: No Content-Security-Policy header

**Area:** Security headers
**Severity:** Medium
**Environment:** prod, homepage document response

**Steps to reproduce**
1. Load https://www.producthunt.com/ with DevTools > Network open.
2. Check the response headers on the document.

**Expected:** A CSP (report-only is fine to start), plus Referrer-Policy.
**Actual:**
```
strict-transport-security: max-age=2592000; includeSubDomains; preload
x-frame-options: SAMEORIGIN
x-content-type-options: nosniff
content-security-policy: (missing)
referrer-policy: (missing)
permissions-policy: (missing)
```
**Evidence:** headers above.

**Impact & suggested fix:** Lots of user content and third-party scripts on the page, and nothing to limit damage if an XSS ever gets in (I didn't find one). Start with `Content-Security-Policy-Report-Only`, tune, then enforce. Set Referrer-Policy explicitly.

---

## F-04: Sign-in modal not announced as a dialog, focus stays on the page behind

**Area:** Sign-in modal
**Severity:** Medium
**Environment:** prod, Chromium 159, desktop, keyboard only

**Steps to reproduce**
1. Open https://www.producthunt.com/, tab to an upvote button, press Enter.
2. Inspect `div[data-test="modal"]`.
3. Press Tab a few times.
4. Same with "Follow" on a product page.

**Expected:** `role="dialog"`, `aria-modal="true"`, focus moves into the modal and stays there, Escape closes and returns focus.
**Actual:** No `role` or `aria-modal` on the modal or its parents. Focus stays on the button that opened it. Tab moves through the page behind the overlay (product names, tags, other vote buttons), never into the sign-in buttons. Escape does close it.

**Evidence:** `evidence/F-04-signin-modal-focus-behind.png` (taken after 12 Tabs, focus is behind the modal)

**Impact & suggested fix:** Keyboard users can't get to the sign-in options and screen readers don't know a dialog opened. Add dialog role/aria-modal/label, move focus in on open, trap Tab, restore focus on close.

---

## F-05: Product page Upvote button only reachable after all comments when tabbing

**Area:** Product page
**Severity:** Medium
**Environment:** prod, Chromium 159, desktop, keyboard only

**Steps to reproduce**
1. Open https://www.producthunt.com/products/hub-20
2. Press Tab from the top of the page until you reach "Upvote • N points" in the right sidebar.

**Expected:** Main action reachable shortly after the product header.
**Actual:** Not reached after 250 Tab presses. Order is header, product tabs, gallery, then every comment (author, Upvote, Report, Share for each), and the sidebar comes after all of that. Same on /products/qa-tech. The button itself is focusable, it's just at the end of the DOM.

**Evidence:** Tab order recorded during testing:
```
Logo > Search > Best Products > ... > Visit website > Overview > Reviews > ... > Login to comment >
[comment author] > Upvote > See who upvoted > Report > Share > [next comment] ... (250 stops, sidebar not reached)
```
**Impact & suggested fix:** Keyboard users basically can't upvote or follow on busy launches. Move the sidebar before comments in the DOM (keep the layout with CSS) or add a skip link to it.

---

## F-06: Search input not updated on browser Back

**Area:** Search
**Severity:** Low
**Environment:** prod, Chromium 159, desktop

**Steps to reproduce**
1. Open https://www.producthunt.com/search?q=notion
2. Change the search text to `figma`, press Enter.
3. Press browser Back.

**Expected:** URL, results and search box all show "notion".
**Actual:** URL and results are back to notion, search box still says "figma".

**Evidence:** `evidence/F-06-search-back-stale-input.png`

**Impact & suggested fix:** Box and results don't match; pressing Enter again searches the wrong thing. Read the input value from the `q` param.

---

## F-07: Search results are buttons, not links

**Area:** Search
**Severity:** Low
**Environment:** prod, Chromium 159, desktop

**Steps to reproduce**
1. Open https://www.producthunt.com/search?q=notion
2. Right-click or middle-click the first result.

**Expected:** Result is a link to `/products/notion`, can be opened in a new tab or copied.
**Actual:** Each result is `<button data-test="spotlight-result-product-...">` with no href. No "open in new tab", no "copy link". Pagination on the same page uses proper links.

**Evidence:** `evidence/F-07-search-results-buttons.png`

**Impact & suggested fix:** Can't open several results in tabs, screen readers say "button". Render results as `<a href="/products/<slug>">`.

---

## F-08: Spaces-only / symbols-only search returns random products

**Area:** Search
**Severity:** Low
**Environment:** prod, Chromium 159, desktop

**Steps to reproduce**
1. https://www.producthunt.com/search?q= (empty) shows the discovery page, no results.
2. https://www.producthunt.com/search?q=%20%20%20 (3 spaces)
3. https://www.producthunt.com/search?q=%27%22%3C%3E%26%25%5C%60 (`'"<>&%\``)

**Expected:** Spaces behave like empty search. Symbols only gives "No products found".
**Actual:** Both return 10 unrelated products (spaces: Wordware, Acti, Base44...; symbols: Read & Give by Bono, Pulse for Elasticsearch...). A 500-char string and a Hindi query correctly show "No products found".

**Evidence:** `evidence/F-08-search-spaces-only.png`

**Impact & suggested fix:** Looks broken to users. Trim the query and show the empty state when nothing searchable is left.

---

## F-09: No h1 on search page, leaderboard skips h2

**Area:** Search, Leaderboard
**Severity:** Low
**Environment:** prod, Chromium 159, desktop

**Steps to reproduce**
1. Open https://www.producthunt.com/search?q=notion and check headings.
2. Open https://www.producthunt.com/leaderboard/daily/2026/11/20 and check headings.

**Expected:** One h1 per page, no skipped levels.
**Actual:** Search page has no h1; the only headings are footer h3s. Page title is the same generic title for any query. Leaderboard goes from h1 straight to h3. (Home and product pages are fine, and `lang="en"` is set on all four.)

**Evidence:** `evidence/F-09-search-no-h1.png`

**Impact & suggested fix:** Heading navigation lands in the footer. Add an h1 like "Results for 'notion'", put the query in the title, make footer headings h2.

---

## F-10: React error #418 (hydration mismatch) in console

**Area:** Frontend
**Severity:** Low
**Environment:** prod, Chromium 159, desktop and mobile

**Steps to reproduce**
1. Open DevTools console.
2. Load https://www.producthunt.com/products/qa-tech, https://www.producthunt.com/leaderboard/daily/2030/1/1, and the homepage at 375px width.

**Expected:** No uncaught errors.
**Actual:**
```
Minified React error #418; visit https://react.dev/errors/418?args[]=HTML&args[]= ...
Minified React error #418; visit https://react.dev/errors/418?args[]=text&args[]= ...   (2030 leaderboard page)
```
Happens on most loads of those pages, not every time. Didn't see it on desktop home or search during my session.

**Evidence:** console output above.

**Impact & suggested fix:** Server and client HTML differ, React re-renders the page. Extra work, possible flicker, and noise in error monitoring. The "text" variant on the future-date page points at a time-based string. Needs a dev build to find the exact component.

---

## F-11: Live product only reachable under a "-deleted-" slug

**Area:** Product page
**Severity:** Low
**Environment:** prod, Chromium 159, desktop

**Steps to reproduce**
1. On the homepage, #3 today is ExtraOrbital; it links to https://www.producthunt.com/products/extraorbital-deleted-1365752 (live, 136 points, "Launching today").
2. Open https://www.producthunt.com/products/extraorbital, which returns 404.
3. Also: https://www.producthunt.com/posts/hub-20 redirects to `/products/agents-hub-deleted-1366053?launch=hub-20`, which is a 404.

**Expected:** Live products have a clean URL. Legacy `/posts/` links either resolve or 404 directly.
**Actual:** As above. The homepage forum sidebar also showed a `p/expert-chase-deleted-1107920` thread.

**Evidence:** `evidence/F-11-live-product-deleted-slug.png`, `evidence/F-11-posts-redirect-to-deleted-404.png`

**Impact & suggested fix:** Makers sharing their launch get a URL that says "deleted", and the normal slug is a 404. Give restored products their slug back and redirect the old one.

---

## F-12: API 401 errors have no `message` field

**Area:** API
**Severity:** Low
**Environment:** prod, api.producthunt.com/v2/api/graphql

**Steps to reproduce**
1. POST `{"query":"{ viewer { user { id } } }"}` to https://api.producthunt.com/v2/api/graphql with no Authorization header.
2. Repeat with `Authorization: Bearer invalid`.

**Expected:** GraphQL error format, each item in `errors` has `message`.
**Actual:** 401 with:
```json
{"data":null,"errors":[{"error":"invalid_oauth_token","error_description":"Please supply a valid access token. ..."}]}
```
The `errors` array is there but the items use `error` / `error_description` instead of `message`.

**Evidence:** response above.

**Impact & suggested fix:** GraphQL clients read `errors[0].message` and get undefined. Add `message`, move the rest under `extensions`.

---

## F-13: HSTS max-age too short for `preload`

**Area:** Security headers
**Severity:** Low
**Environment:** prod, homepage

**Steps to reproduce**
1. Load https://www.producthunt.com/ and check `strict-transport-security`.

**Expected:** max-age at least 31536000 (1 year) when `preload` is set.
**Actual:** `max-age=2592000; includeSubDomains; preload` (30 days).

**Evidence:** header above.

**Impact & suggested fix:** Doesn't meet the preload list requirement and HSTS expires after 30 days without a visit. Raise to 1 year.

---

## F-14: csrf_token and other cookies missing Secure flag

**Area:** Cookies
**Severity:** Low
**Environment:** prod, Chromium 159, logged out (names and flags only)

**Steps to reproduce**
1. Load https://www.producthunt.com/, open DevTools > Application > Cookies.

**Expected:** All first-party cookies have Secure.
**Actual:**
```
_producthunt_session_production  HttpOnly  Secure  Lax   (ok)
csrf_token                       -         -       Lax
visitor_id, track_code           -         -       Lax
first_visit, first_referer       -         -       Lax
```
**Evidence:** above.

**Impact & suggested fix:** HSTS covers most of this, but on a first visit these could go over plain HTTP. Add Secure.

---

## F-15: Small tap targets on mobile

**Area:** Mobile
**Severity:** Low
**Environment:** prod, Chromium 159, 375x740 with touch

**Steps to reproduce**
1. Open https://www.producthunt.com/ at 375x740.
2. Measure the menu (hamburger) button and the small avatar buttons in the comment previews.

**Expected:** At least 24x24px.
**Actual:** Menu button is 24x14. Avatar buttons are 16x16 (homepage and leaderboard); a few of them have an image with no alt, so the button has no name.

**Evidence:** `evidence/F-15-mobile-hamburger-24x14.png` (button outlined in pink)

**Impact & suggested fix:** Easy to miss, especially the menu. Add padding to the hit area and an aria-label on avatar buttons.

---

## F-16: 404 pages use different titles/robots depending on route

**Area:** Routing
**Severity:** Low
**Environment:** prod, Chromium 159, desktop

**Steps to reproduce**
Open each and check status, title and robots meta:
`/products/qa-zz-nonexistent-8812`, `/@qa_zz_nonexistent_8812`, `/posts/qa-zz-nonexistent-8812`, `/topics/qa-zz-nonexistent-8812`, `/categories/qa-zz-nonexistent-8812`, `/p/qa-zz-x/qa-zz-y`, `/qa-zz-random-root`

**Expected:** Same 404 page and metadata everywhere.
**Actual:** All are real 404s with the same body, but:
```
/products/..., /@user                         title "Page not found | Product Hunt"                  robots "noindex, nofollow"
/posts/, /topics/, /categories/, /p/, root    title "Product Hunt – The best new products in tech."  robots "noindex"
```
**Evidence:** `evidence/F-16-notfound-products.png`, `evidence/F-16-notfound-posts-generic-title.png`

**Impact & suggested fix:** Broken links look like the homepage in tabs/history/analytics. Set title and robots once in the shared 404 handler.

---

## F-17: No skip link, vote buttons announced as just a number

**Area:** Homepage
**Severity:** Low
**Environment:** prod, Chromium 159, desktop, keyboard

**Steps to reproduce**
1. Open https://www.producthunt.com/ and press Tab once.
2. Keep tabbing to the first product's vote and comment buttons.
3. Check the X and LinkedIn icons in the footer.

**Expected:** First Tab gives "Skip to content". Buttons have names like "Upvote Hub (300)". Icon links have a label.
**Actual:** First stop is the logo, no skip link (same on product and leaderboard). Vote/comment buttons are named just "300" / "155". Footer X and LinkedIn links have only an SVG and no name.

**Evidence:** Tab order: `1 Logo ... 16 "155" button, 17 "300" button, 18 "2. QA.tech MCP"`

**Impact & suggested fix:** Screen reader users hear "300, button" with no context. Add skip link and aria-labels.

---

## Positive observations
- All random slugs under `/products/`, `/posts/`, `/topics/`, `/categories/`, `/@user`, `/p/x/y`, root, and `/leaderboard/daily/abc/1/1` return a real 404 with noindex.
- Leaderboard for future dates (2030/1/1) and pre-2013 dates (1999/1/1) show a clear message. 29 Feb 2024 works.
- Search: `"><i id="qa-reflect">qa</i>` shows as plain text, no element created in the DOM. 500 chars, special characters, emoji and Hindi are all handled without errors or layout breaking. Typo "notoin" still finds Notion.
- Search pagination uses real links and works with back/forward/reload.
- Logged-out gating works: upvote and follow show the sign-up modal, comments show "Login to comment", `/posts/new` redirects to login. No vote request is sent. Escape closes the modal.
- Vote counts on homepage cards match the product page.
- Product pages have consistent title, og tags and canonical. `/posts/notion` redirects to a product page.
- No broken images on the homepage, all have alt text.
- Focus outline visible on every homepage Tab stop I checked (45).
- Mobile 375px: no horizontal scroll on home, search, product or leaderboard. Menu and search work.
- Session cookie is HttpOnly, Secure, SameSite=Lax. X-Frame-Options and nosniff set, no X-Powered-By, no mixed content, no keys or tokens in the page source.

## Investigated, not a bug
- "Visit website" links go straight to the maker's site with `?ref=producthunt&utm_source=producthunt`, `rel="noreferrer noopener ugc"`. No `/r/` redirect, so nothing to check there.
- Datadog `pub...` key in RUM requests: client tokens are public by design.
- Console errors "Provider's accounts list is empty" / FedCM / "Not signed in with the identity provider": Google One Tap when the browser isn't logged in to Google.
- Meta Pixel "Invalid parameter format for currency" warning: third-party config, no user impact.
- `ERR_ABORTED` / `ERR_BLOCKED_BY_ORB` on tracking requests (e.producthunt.com, t.co, facebook): beacons cancelled on navigation.
- Leaderboard rank vs score mismatch: the page explains score is live and rank is fixed at end of day.
- `/posts/notion` goes to "notion-2" (home sensors), not the Notion workspace. That older launch likely owns the slug.

## Not tested / follow-ups
- Markdown version of pages served to automated clients: couldn't reproduce. The browser always got HTML; a direct request was blocked by Cloudflare's challenge and I didn't go further. Worth checking with an allowlisted IP.
- Logged-in flows (vote, comment, follow, submit).
- Firefox and Safari, and testing with an actual screen reader.
- JS bundles not checked for secrets, only the page HTML.
