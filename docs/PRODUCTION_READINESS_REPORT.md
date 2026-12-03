# Motobond Industries: Production Readiness Report (Phase 4B)

Scope: audit of `motobond-client-final.zip` and `motobond-server-phase7.zip` against the PRD, plus the minimum fixes needed to deploy on Vercel + Render + MongoDB Atlas. Nothing was deployed. No database was touched. No inventory business logic was changed.

## 1. Verdict

**The code is deployable after the fixes below, but I cannot call it verified.** The audit environment had no access to the npm registry, MongoDB or a browser, so the backend test suites, the Vite build, ESLint and every live check must be run on your machine (section 4 lists the exact commands). What was checked here is real and listed separately from what was not.

Two problems would have broken the deployed site and are now fixed:

1. In production the frontend would have called `http://localhost:5000/api` if `VITE_API_URL` was missing, i.e. every visitor's own computer.
2. There was no `vercel.json`, so opening or refreshing any deep link (`/admin/products`, `/employee/cutting`) on Vercel would have returned a 404.

## 2. What was inspected

Read in full: both `package.json` files, `server.js`, `config/`, `middleware/`, `models/`, `routes/`, `controllers/`, `services/`, `utils/`, `TESTING.md`, the client's `index.html`, `vite.config.js`, `App.jsx`, `config/`, `api/`, the Excel export code, the website enquiry service, navigation and `.gitignore` / `.env.example` files. Test files were read for structure; only the dependency-free ones were executed.

### Confirmed good (no change needed)

| Area | Finding |
|---|---|
| Port | `app.listen(process.env.PORT \|\| 5000)`: Render-compatible (Express binds all interfaces). |
| Database | `MONGO_URI` read from the environment; clean exit with a message if missing. Database name fixed to `motobond_inventory` in code. |
| Transactions | Stock-in and cutting use `withTransaction`; works on Atlas (replica set). |
| API responses | Errors return generic messages; internal details are logged, never returned. A test asserts this. |
| Secrets | No `.env`, key, token or connection string in either archive (pattern scan). |
| Forbidden name | The forbidden former company name appears nowhere in the project (the only hit is the guard test in `server/test/contract/apiContract.test.js` that searches for it). |
| Routing in-app | Every internal link target (navigation config, buttons, footer) matches a registered route. |
| Frontend/backend contract | Every endpoint the client calls exists on the server (static contract test: 4/4 pass). |
| Business rules (code review) | Unique roll IDs (unique index + generated IDs); per-roll remaining length; cut beyond remaining length refused, with an atomic conditional update inside a transaction; damaged/exhausted rolls excluded from usable stock, value and low-stock; every receipt and cut recorded as a transaction. |
| Excel exports | Client-side (`exceljs`, lazily imported so the website bundle is unaffected). Products export is on the Admin Products page; history export only appears on the Admin route (`allowExport`), never on the Employee route. History export walks every page and refuses to produce a truncated file. |
| Images | All site images are WebP, largest 31 KB. |

## 3. Changes made

| File | Change | Why |
|---|---|---|
| `client/src/config/env.js` | Localhost fallback only when `import.meta.env.DEV`; trims whitespace. | Production must never call localhost. |
| `client/src/api/client.js` | Request interceptor: if no API URL, fail with "The API address is not configured. Set VITE_API_URL ... and redeploy." | A missing variable now shows a clear message instead of a silent wrong-host call. |
| `client/vercel.json` (new) | Rewrite every path to `/index.html`. | Deep links and refresh on Vercel. |
| `client/public/robots.txt` (new) | Allow `/`, disallow `/admin` and `/employee`. | PRD SEO item; keeps internal portals out of search. Also stops `/robots.txt` returning the app's HTML under the new rewrite. |
| `client/.gitignore` | Added `.env.*` (keeping `.env.example`), `.vercel`, OS files. | Previously `.env.production` etc. would have been committed. |
| `client/.env.example` | Added production guidance; first line unchanged. | Documentation; contract test still passes. |
| `client/package.json` | `engines.node: 22.x`. | Pins the Node major used for this audit (22), which Render and Vercel both offer, so builds do not drift. |
| `client/README.md` | Rewritten (was outdated: "admin portal foundation only"). | Accuracy. |
| `server/server.js` | CORS allow-list from `CLIENT_URL`; health adds `database` state; logs the port. | See below. Mount lines and order untouched (existing wiring test assertions replayed: 10/10). |
| `server/config/cors.js` (new) | Pure function building CORS options. | Testable without express. |
| `server/config/db.js` | Google DNS override now skipped when `NODE_ENV=production`; connection errors are redacted; Atlas hint on server-selection failure. | Don't hard-code a resolver on the host; never log credentials; make the #1 deploy failure obvious. |
| `server/utils/redact.js` (new) | Strips `mongodb(+srv)://...` and exact secret values from log text. | Credentials never reach Render logs. |
| `server/test/corsConfig.test.js` (new) | 9 tests for CORS and redaction. | Covers the new code. Added to `npm test`. |
| `server/package.json` | `engines.node: 22.x`; `main` corrected to `server.js` (was a non-existent `index.js`); new test added to `npm test`. | Deploy hygiene. |
| `server/.env.example` (new) | `MONGO_URI`, `PORT`, `CLIENT_URL`, `NODE_ENV`, `PRICE_BASIS` with empty values. | There was no template. |
| `server/.gitignore` | Added logs, OS files, coverage (`.env*` rules already correct). | Hygiene. |
| `server/TESTING.md` | Appended Phase 4B section and deployment smoke test. | Documentation. |
| `.gitignore` (repo root, new) | Safety net for monorepo root. | Covers `.env*`, `node_modules`, `dist`, keys. |
| `docs/DEPLOYMENT.md`, `docs/PRODUCTION_READINESS_REPORT.md` (new) | This report and the runbook. | Deliverables. |

Behaviour notes on the two backend changes:

- **CORS:** with `CLIENT_URL` unset the server behaves exactly as before (allows every origin) and, only when `NODE_ENV=production`, prints a warning. With it set, only those origins are allowed; others receive no CORS headers (the browser blocks them; the server does not error). Requests with no `Origin` (curl, Render health checks) still work.
- **Health:** `GET /api/health` still returns 200 whenever the process is up and still contains `message`; it gains `"database": "connected" | "connecting" | "disconnected" | "disconnecting"`. It deliberately does not return 503 on a database blip, so Render does not restart a healthy service.

Not changed: schemas, services, controllers, routes, validators, any client page or component, the database.

## 4. Build and test results

### Executed in the audit environment (Node 22.23, no network)

| Check | Result |
|---|---|
| Backend syntax, `node --check` on all 45 `.js` files | Pass, 0 failures |
| Static contract test (`test/contract/apiContract.test.js`) | **4/4 pass**, re-run after edits |
| New CORS + redaction tests (`test/corsConfig.test.js`) | **9/9 pass** |
| Existing `server.js` wiring assertions (mounts, `connectDB();`, route order), replayed as text checks | 10/10 pass |
| Client: all 84 `.js`/`.jsx` files parse (esbuild) | Pass, 0 failures |
| Client: module graph and assets resolve (esbuild bundle, npm packages left external) | Pass. **This is not the Vite build.** |
| Client: every imported npm package is declared in `package.json` | Pass |
| `env.js` executed for production/development and URL variants | 6/6 as designed; production output contains no `localhost` |
| Secret scan, forbidden-name scan, link/route cross-check | Clean |

### NOT executed here: run these on your machine

| Check | Command | Needs |
|---|---|---|
| Product APIs, Vendor APIs, Stock-in, Cutting, Inventory, Dashboard calculations, Low-stock, History, vendor purchases (7 stand-in suites) | `cd server && npm install && npm test` | `express`, `mongoose` installed. Uses the in-memory stand-in, no Atlas. |
| The same flows against real MongoDB, including 8 parallel cuts on one roll | `cd server && npm run test:atlas` | `MONGO_URI` in `server/.env`. Uses a throw-away `motobond_test_*` database and refuses to touch `motobond_inventory`. |
| Frontend production build | `cd client && npm install && npm run build` | Vite 8, Tailwind 4 installed. |
| Lint | `cd client && npm run lint` | ESLint 10 installed. |
| Both Excel exports | Manual: Admin > Products > Export; Admin > Stock History > Export; open both files in Excel | Running app. No automated test exists for the exports. |
| Responsive layout, console free of errors | Manual (TESTING.md checklist F) | Browser. |
| Live backend and CORS | See DEPLOYMENT.md sections 3, 5 and 6 | Deployed services. |

`npm install` could not run here, so I could not confirm that the dependency versions in the two `package.json` files (for example `express ^5.3.0`, `mongoose ^9.13.1`, `vite ^8.4.0`) resolve from the registry. They are your own versions, and your local install is the evidence that they do.

## 5. Remaining issues

Ordered by how likely they are to hurt you.

1. **Render free plan cold start vs the 15-second request timeout.** After 15 minutes idle the first request waits roughly 30 to 60 seconds; `client/src/api/client.js` gives up at 15 s, so a reviewer opening the site cold can see an error before pressing Try again. Decide: Starter plan, or a free uptime ping on `/api/health`, or I can raise the timeout (one-line change) on your approval. I did not change it because it alters behaviour for genuine failures too.
2. **SEO placeholders.** `client/index.html` canonical, `og:url` and `og:image` still say `https://www.example.com/`. They need your real address, which does not exist until Vercel deploys. `sitemap.xml` is also pending the address. Exact edits: DEPLOYMENT.md section 7.
3. **Google Analytics / Search Console are not integrated** (PRD item). Needs your measurement ID and verification tag.
4. **Demo seed script was not in the upload.** You mentioned one; neither archive contains it, so it was not audited, and I cannot confirm what the Atlas database currently holds. If it is meant to be part of the submission ("database with sample data"), it must be added to the repository. The PRD also asks for at least 200 products to be supported.
5. **No lockfiles in the archives.** Commit both `package-lock.json` files so deploys install the versions you tested.
6. **Handover document not in the upload.** Only `server/TESTING.md` was present.
7. **PRD gaps in existing behaviour (not deployment blockers, not changed):**
   - The enquiry form does not send anything. It says so honestly in the UI ("your enquiry has not been sent"), but the PRD lists an enquiry section.
   - Nothing in the app or API can mark a roll damaged or create an `ADJUSTMENT` transaction. The read side (exclusion of damaged stock, the Adjustment filter) exists; the write side does not. PRD: "all stock receipts, cuts and adjustments must be recorded".
   - Stock-in records vendor and invoice in the transaction note; there is no separate purchase-price field per receipt.
8. **No authentication, by PRD design.** Anyone who knows the API address can create, edit or delete data (including `DELETE /api/products/:id?permanent=true`, which is blocked only when records reference the product). CORS limits browsers, not other tools. Acceptable for the assessment; do not reuse this setup for real company data.
9. **Unused dependencies:** `recharts` (client) and `morgan` (server) are declared but never imported. Harmless; left in place.
10. **`VITE_API_URL` is baked in at build time**: changing it requires a Vercel redeploy. Vercel preview URLs are blocked by CORS unless added to `CLIENT_URL`.

## 6. What you need to do next

1. Copy the changed files into your project (a patch and a full updated copy are supplied).
2. Run the "NOT executed" commands in section 4 and fix anything they report.
3. Tell me when you approve; then follow `docs/DEPLOYMENT.md`. I have not deployed anything.
