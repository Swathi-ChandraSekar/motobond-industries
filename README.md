# Motobond Industries

Company website plus internal inventory system for adhesive-tape supply (MERN: MongoDB, Express, React, Node).

| Part | What it is | Where |
|---|---|---|
| Public website | Single-page company site (Home, About, Products, Industries, Capabilities, Contact) | `/` |
| Employee Portal | Inventory, add stock, tape cutting, stock history | `/employee` |
| Admin Portal | Dashboard, products, vendors, low stock, inventory, add stock, history with Excel export | `/admin` |
| API | Express + MongoDB (Mongoose) REST API | `server/`, served under `/api` |

> **Security note:** by design (PRD requirement) the portals have **no login**. Anyone who can open `/admin` or `/employee` can use them and the API behind them. Do not treat this as production-safe for real stock data until authentication is added or access is restricted at the hosting level.

## Project layout

```
client/   React 19 + Vite + Tailwind CSS 4 (website and both portals)
server/   Express 5 + Mongoose 9 API, tests in server/test
docs/     DEPLOYMENT.md, PRODUCTION_READINESS_REPORT.md, SEO_AND_ANALYTICS.md, AI_TOOLS_AND_PROMPTS.md
```

## Prerequisites

- **Node.js 22.x** (pinned in both `package.json` files) and npm
- A **MongoDB** database. A free MongoDB Atlas cluster is the supported route (see "Database setup")

## Installation

```bash
git clone <your-repo-url> motobond && cd motobond

cd server && npm install && cd ..
cd client && npm install && cd ..
```

## Configuration

**Backend** (`server/.env`, copy from `server/.env.example`):

| Variable | Required | Purpose |
|---|---|---|
| `MONGO_URI` | yes | MongoDB connection string. The server exits at start-up if it is missing |
| `PORT` | no | API port (default `5000`) |
| `CLIENT_URL` | production | Allowed website origin(s), comma-separated. Empty = any origin (development only) |
| `NODE_ENV` | no | `production` on Render |
| `PRICE_BASIS` | no | `per_roll` (default) or `per_metre`: how `purchasePrice` is used to value stock |

**Frontend** (`client/.env`, copy from `client/.env.example`):

| Variable | Required | Purpose |
|---|---|---|
| `VITE_API_URL` | yes | API base URL **including `/api`**, e.g. `http://localhost:5000/api` |
| `VITE_SITE_URL` | before launch | Your real public origin (SEO tags and sitemap; see `docs/SEO_AND_ANALYTICS.md`) |
| `VITE_GA_MEASUREMENT_ID` | optional | Google Analytics 4 ID |
| `VITE_GSC_VERIFICATION` | optional | Search Console HTML-tag verification token |

Every `VITE_` value is public (baked into the built JavaScript). Never put secrets in one.

## Running locally

Two terminals:

```bash
# 1. API  -> http://localhost:5000   (health check: http://localhost:5000/api/health)
cd server && npm run dev        # or: npm start

# 2. Website + portals -> http://localhost:5173
cd client && npm run dev
```

`/api/health` always answers while the server is up and reports `"database": "connected"` once MongoDB is reachable.

Production build of the frontend: `cd client && npm run build` (output in `client/dist`; `npm run preview` serves it).

## Database setup

1. Create a free cluster at <https://www.mongodb.com/atlas>.
2. **Database Access:** create a database user (username + password).
3. **Network Access:** allow your IP (local development) and your Render service (production).
4. **Connect > Drivers:** copy the `mongodb+srv://...` string into `MONGO_URI` in `server/.env`, replacing the user and password placeholders. If the password contains special characters, URL-encode them.
5. Start the server. It uses the database **`motobond_inventory`**; collections (`products`, `vendors`, `rolls`, `transactions`) and unique indexes (SKU, roll ID) are created automatically.

### Sample data (optional)

`server/sample-data/` holds 4 demo products and 2 demo vendors, all labelled as demo/sample.

```bash
cd server
npm run seed:sample -- --dry-run     # validates the files against the real schemas; no database needed
npm run seed:sample -- --confirm     # writes to the database in MONGO_URI
```

The seed is additive and re-runnable (existing SKUs and vendor names are skipped; nothing is overwritten or deleted).
It does **not** create rolls. To get stock: open `/admin/stock-in` (or `/employee/stock-in`), pick a demo product and vendor, and receive some rolls. Then try cutting at `/employee/cutting`, and check Inventory, Low Stock and History.
Delete the demo rows from the Admin portal (deactivate products) when you start with real data.

## Testing

```bash
cd server && npm test                 # 194 tests, in-memory database stand-in, no MongoDB needed
cd server && npm run test:contract    # every endpoint the React app calls exists on the server
cd server && npm run test:atlas       # optional: real MongoDB, throw-away database, needs MONGO_URI
cd client && npm run build            # production build check
cd client && npm run lint             # ESLint
```

See `server/TESTING.md` for what each test proves and a manual checklist.

### Excel export

Admin portal: **Products** page (export products) and **Stock history** page (export the currently filtered history).
Files are generated in the browser with ExcelJS (`client/src/utils/excel/`), so the API must be reachable and the browser must allow downloads.

## Deployment

Backend on Render, frontend on Vercel, database on Atlas: follow `docs/DEPLOYMENT.md`.
`client/vercel.json` rewrites all paths to `index.html` (deep links like `/admin/products` work) and sends `X-Robots-Tag: noindex` for the portals.

## SEO and analytics

Page titles, meta descriptions, Open Graph/Twitter tags, `robots.txt`, `sitemap.xml`, Google Analytics and Search Console are covered in `docs/SEO_AND_ANALYTICS.md`. No domain, analytics ID or verification code is committed; you supply them as environment variables.

## Website notes

- Imagery lives in `client/src/assets/images` and is wired through `client/src/website/data/images.js`.
- Motion: entrance animations, hover effects and button effects are CSS/React only and fully disabled under the visitor's "reduce motion" setting. Styles are scoped to `.mb-site`, so the portals are unaffected.
- The enquiry form currently **does not send** the message anywhere (it tells the visitor so). Connect it in `client/src/website/services/enquiry.js` (a backend endpoint or a form service) before relying on it.
- Contact details (phone, email, address) are in `client/src/website/data/content.js`. The phone number is a placeholder: replace it with the real one.

## Troubleshooting

| Symptom | Fix |
|---|---|
| Server exits: `MONGO_URI is not set` | Create `server/.env` from `.env.example` |
| `MongooseServerSelectionError` | Atlas Network Access does not include your IP, or wrong user/password |
| Website shows API errors | `VITE_API_URL` wrong or missing `/api`; restart `npm run dev` after editing `.env` |
| Browser blocks API calls (CORS) | Put the exact website origin in `CLIENT_URL` (no trailing slash) |
| Excel download does nothing | API unreachable, or browser blocked the download; check the browser console |

## Branding

The company name is **Motobond Industries**. A test (`server/test/contract/apiContract.test.js`) fails the build if a forbidden former company name appears anywhere in the client.
