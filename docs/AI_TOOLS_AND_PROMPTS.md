# AI Tools and Prompts

This file records how AI was used on the project, so the work can be reviewed and repeated.
Only what is actually known is recorded here. Items marked **(fill in)** were not available when this file was written and must be completed by the project owner.

## Tools used

| Tool | Used for | Notes |
|---|---|---|
| Claude (Anthropic), via Claude Code / claude.ai | Merging website improvements into the Phase 4B project, SEO tooling, README and docs, verification runs | Session of 3 Dec 2026 (details below) |
| Earlier phases (project scaffolding, backend, inventory logic, portals) | **(fill in: tool names and versions)** | Prompts from earlier phases were not supplied |

## Human-review rules applied

- AI output is checked by running it: `npm test` (194 tests), `npm run build`, screenshots at phone/tablet/desktop widths, a backend start-up check.
- No tests are removed or weakened to make a change pass.
- Domains, analytics IDs, verification codes and secrets are never invented; they come from environment variables the owner sets.
- The company name is "Motobond Industries" only (guarded by a test).

## Prompt used for the website polish and verification (3 Dec 2026)

Summarised faithfully; wording shortened.

> Merge the correct website improvements into my latest project; do not replace it with an older ZIP.
> **Website:** reduce excess empty space in the mobile hero; fix the awkward About image; improve image sizing, cropping and spacing; make mobile professional; check tablet and desktop; add subtle entrance animations, smooth transitions, image hover and button effects; respect reduced-motion.
> **Preserve:** do not change portal design; do not break backend, APIs, auth or database; keep inventory features, dependencies and tests; never use the forbidden former company name, use "Motobond Industries".
> **SEO and docs:** titles, meta descriptions, Open Graph, sitemap.xml, robots.txt, SEO-friendly URLs, Google Analytics and Search Console instructions, complete README, database and sample-data instructions, AI tools and prompts documentation. Do not invent a domain, analytics ID or verification code.
> **Testing:** frontend build, backend start-up, existing tests, Excel export, API connections, broken images and imports; do not delete tests; report what cannot be tested.
> **Output:** one complete ZIP named `motobond-industries-final-verified.zip`, excluding node_modules and caches.

Outcome notes: the second ZIP named in the prompt (`motobond-website-polish.zip`) was not actually attached (both uploads were identical copies of the Phase 4B project), so the improvements were implemented directly in the Phase 4B code.

## Reusable prompt templates

**Bug fix**
> In `<file>`, `<symptom>` happens when `<steps>`. Find the root cause, fix it with the smallest change, add or update a test that fails before and passes after, and run `npm test` in `server/` and `npm run build` in `client/`.

**New API endpoint**
> Add `<METHOD /api/path>` following the existing controller/route/service split in `server/`. Validate input with `server/utils/validators.js`, return errors through `middleware/errorHandler.js`, add tests using `test/helpers/fakeDb.js`, and make sure `test/contract/apiContract.test.js` still passes.

**Website change**
> Change only files under `client/src/website`. Keep the `mb-` design tokens, keep reduced-motion behaviour, do not touch `client/src/pages/admin|employee` or `components/common`. Verify at 390, 820 and 1440 px.

**Copy / SEO**
> Rewrite `<section>` copy for `<audience>`. Do not invent facts, numbers, customers or certifications; use only what is in `content.js`.

## Prompts from earlier phases **(fill in)**

Paste the original Phase 1-4B prompts here if you want the full history recorded.
