# Motobond Industries: Deployment Guide

Order matters because each service needs the address of the next one:

1. **GitHub**: push the code (no secrets).
2. **MongoDB Atlas**: database user, network access, connection string.
3. **Render**: backend. Gives you the API address.
4. **Vercel**: frontend. Needs the API address. Gives you the website address.
5. **Render again**: tell the backend the website address (`CLIENT_URL`).
6. **Verify**, then do the post-deploy SEO edits.

Nothing in this guide has been run against your accounts. Every value in `<angle brackets>` is yours to fill in.

---

## 0. Before you start

- Node.js **22.x** is pinned in both `package.json` files (`engines`). Use Node 22 locally too.
- Commit both `package-lock.json` files (`client/` and `server/`). They were not in the files supplied for this audit; they exist on your machine after `npm install`. Without them, Render and Vercel install whatever versions are newest inside the `^` ranges, which can differ from what you tested.
- Run `npm test` in `server/` and `npm run build` in `client/` on your machine first. Both need real `node_modules` (see the report: these could not be run in the audit environment).

---

## 1. GitHub

Expected layout (the contract test needs `client/` and `server/` side by side):

```
motobond/
  .gitignore          <- the repo-root one supplied with this audit
  client/
  server/
  docs/
```

### 1a. Check nothing secret is about to be committed

From the repo root:

```bash
git status
git check-ignore -v server/.env client/.env     # each line printed = that file IS ignored (good)
```

After staging (`git add -A`), list exactly what will be committed and read it:

```bash
git diff --cached --name-only
```

Search the staged list for secrets. Git Bash / macOS / Linux:

```bash
git diff --cached --name-only | grep -iE "\.env($|\.)|\.pem|\.key|node_modules|dist/"
```

PowerShell:

```powershell
git diff --cached --name-only | Select-String -Pattern "\.env($|\.)|\.pem|\.key|node_modules|dist/"
```

The only match allowed is `.env.example`. If anything else appears, run `git reset` and fix `.gitignore` before continuing.

### 1b. First push (new repository)

Create an empty repository on GitHub (no README, no .gitignore), then:

```bash
git init
git branch -M main
git add -A
git commit -m "Motobond Industries inventory system: production readiness"
git remote add origin https://github.com/<your-user>/<your-repo>.git
git push -u origin main
```

### 1c. Existing repository

```bash
git status
git add -A
git diff --cached --name-only       # read it (see 1a)
git commit -m "Phase 4B: production readiness"
git push
```

### 1d. If a `.env` or password was ever committed

Deleting the file in a later commit does **not** remove it from history. Treat the password as leaked: in Atlas, **Database Access > Edit user > Edit Password**, use the new one in Render, and never reuse the old one.

---

## 2. MongoDB Atlas

1. **Cluster**: any Atlas cluster works, including free M0, because Atlas clusters are replica sets. This matters: stock-in and cutting use MongoDB transactions, which need a replica set. A plain standalone `mongod` would reject them.
2. **Database Access** > Add New Database User:
   - Authentication: Password. Username e.g. `motobond_app`. Use a long generated password.
   - Privileges: *Read and write to any database* (simplest), or a custom role with `readWrite` on `motobond_inventory`.
   - If the password contains `@ : / ? # [ ] %`, URL-encode those characters in the connection string (`@` becomes `%40`). Letters and digits only avoids the problem.
3. **Network Access** > Add IP Address. Render's servers do not have one fixed address, so choose one:
   - **Simplest (fine for an assessment project): `0.0.0.0/0` (Allow access from anywhere).** Security then rests entirely on the database user's password, so make it strong and unique.
   - **Stricter:** add the ranges shown in Render under *your service > Connect (top right) > Outbound tab*. These are shared regional ranges, and Render can change them; if the app suddenly cannot reach Atlas, re-check that list. Dedicated static IPs need a Render Pro plan.
4. **Connection string**: Database > Connect > Drivers > copy the `mongodb+srv://...` string and replace `<password>` with the real one. This is your `MONGO_URI`. Treat it like a password: it goes only into Render's Environment tab and your local `server/.env`, never into Git, the frontend, chat messages or screenshots.
5. **Database name**: the code always uses the database `motobond_inventory` (set in `server/config/db.js`), whatever name the connection string contains. Sample data must live in that database.

---

## 3. Render (backend)

1. Render Dashboard > **New +** > **Web Service** > connect your GitHub account > select the repository.
2. Fill in exactly:

| Field | Value |
|---|---|
| Name | `motobond-api` (becomes `https://motobond-api.onrender.com`; if taken, Render adds a suffix; use the URL it shows) |
| Region | Closest to your users and your Atlas cluster (for India, Singapore) |
| Branch | `main` |
| **Root Directory** | `server` |
| Runtime / Language | Node |
| **Build Command** | `npm install` |
| **Start Command** | `npm start` |
| Instance Type | Free for testing (see "Free plan sleeps" below); Starter for always-on |

3. **Environment Variables** (Add Environment Variable). Enter `MONGO_URI` only here, never in a file in the repository:

| Key | Value |
|---|---|
| `MONGO_URI` | your Atlas connection string from step 2.4 |
| `NODE_ENV` | `production` |
| `CLIENT_URL` | leave unset for now; set it in step 5 once Vercel gives you the website address |

   Do **not** set `PORT` (Render sets it and the server reads it). `PRICE_BASIS` is optional (`per_roll` default).
4. **Advanced** > **Health Check Path**: `/api/health`.
5. **Create Web Service**. Open the **Logs** tab and wait for both lines:

```
Server running on port 10000
MongoDB Connected Successfully: <cluster-host>/motobond_inventory
```

6. **Verify the backend**: open `https://<your-service>.onrender.com/api/health`. It must show:

```json
{"message":"Motobond API is running","database":"connected"}
```

Then open `/api/products`, `/api/dashboard`, `/api/low-stock` and `/api/transactions?limit=5`. Each should return JSON with real records.

If Node is not 22.x in the build log, add environment variable `NODE_VERSION` = `22` and redeploy.

### Backend troubleshooting

| What you see | Cause and fix |
|---|---|
| Logs: `MongooseServerSelectionError` / the Atlas hint line, service restarts repeatedly | Atlas Network Access does not allow Render. Redo step 2.3. |
| Logs: `bad auth` / `Authentication failed` | Wrong database username or password, or an un-encoded special character in the password. |
| Logs: `MONGO_URI is not set` | Variable missing or misspelled in Render's Environment tab. |
| `/api/health` shows `"database":"connecting"` for more than a minute | Same causes as the first two rows. |
| Browser console: `blocked by CORS policy` | `CLIENT_URL` does not exactly match the website address (step 5). |

### Free plan sleeps

Render free web services stop after about 15 minutes without traffic, and the next request waits roughly 30 to 60 seconds for a cold start. The frontend gives up after 15 seconds, so the first page load after idle can show a "server took too long" message; pressing **Try again** works once the service is awake. Options: use the Starter plan; or ping `https://<service>.onrender.com/api/health` every 5 to 10 minutes from a free monitor (UptimeRobot, cron-job.org); or open the health URL yourself a minute before a demo.

---

## 4. Vercel (frontend)

1. Vercel Dashboard > **Add New...** > **Project** > import the same GitHub repository.
2. Configure exactly:

| Field | Value |
|---|---|
| **Root Directory** | `client` (click Edit and choose the folder). `vercel.json` only works when it is inside the Root Directory |
| Framework Preset | Vite (auto-detected) |
| Build Command | `npm run build` (default) |
| Output Directory | `dist` (default) |
| Install Command | default |

3. **Environment Variables** (before the first deploy):

| Name | Value | Environments |
|---|---|---|
| `VITE_API_URL` | `https://<your-service>.onrender.com/api` | Production (and Preview if you use previews) |

   Rules: it **must end with `/api`**, with no trailing slash after it, and it is public (never put a secret in a `VITE_` variable). It is baked in at build time: **if you ever change it, you must Redeploy.** A production build has no localhost fallback; if the variable is missing, pages show "The API address is not configured".
4. **Deploy.** Vercel gives you the website address, e.g. `https://motobond-inventory.vercel.app`.
5. **Verify routing** (this is what `client/vercel.json` provides):
   - Open `/`, `/employee` and `/admin` from the address bar.
   - Open `/admin/products` and `/employee/cutting` directly, then press **Refresh**. They must load (not Vercel's 404).
   - Open an unknown path such as `/nothing-here`: the app's own "not found" page appears.
6. **Verify the API link**: open DevTools > Network on the Employee dashboard. Requests must go to `...onrender.com/api/...` (status 200), never `localhost`.
7. Try an Excel download: Admin > Products > Export, and Admin > Stock History > Export.

---

## 5. Render again: allow the website

In Render > your service > **Environment**, add:

| Key | Value |
|---|---|
| `CLIENT_URL` | `https://<your-vercel-address>` (scheme + host only, no path; a trailing slash is tolerated) |

Saving restarts the service. Several addresses can be listed, comma-separated (for example your `.vercel.app` address and a custom domain). Vercel **preview** deployments have different addresses and will be blocked unless you add them.

Check: reload the website; the dashboards load with no CORS error in the console. To confirm the lock works, run in any browser console on another site: `fetch("https://<your-service>.onrender.com/api/products")`. It must be blocked by CORS.

---

## 6. MongoDB Atlas: verify connectivity

- `/api/health` shows `"database":"connected"`.
- Atlas > Database > Browse Collections > `motobond_inventory`: `products`, `vendors`, `rolls`, `transactions` appear and grow when you use the site.
- Render logs show the connected line from step 3.5.

---

## 7. After you know the real website address (SEO)

`client/index.html` contains placeholder `https://www.example.com/` in three places. Until replaced, the page tells search engines its canonical address is example.com. Replace all three with your real address, commit, and push (Vercel redeploys):

```html
<link rel="canonical" href="https://<your-address>/" />
<meta property="og:url" content="https://<your-address>/" />
<meta property="og:image" content="https://<your-address>/og-image.jpg" />
```

Add `client/public/sitemap.xml`:

```xml
<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
  <url><loc>https://<your-address>/</loc></url>
</urlset>
```

and add this line to `client/public/robots.txt`:

```
Sitemap: https://<your-address>/sitemap.xml
```

Google Analytics and Search Console are not wired in yet. They need your GA measurement ID and Search Console verification tag; the placeholder comment is in `client/index.html`.

---

## 8. Rolling back

- **Frontend:** Vercel > Deployments > pick an earlier green deployment > **Promote to Production**.
- **Backend:** Render > your service > **Events/Deploys** > **Rollback** to an earlier deploy, or `git revert` and push.
- Neither action touches database contents.
