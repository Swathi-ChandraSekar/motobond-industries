# Motobond Industries - Client

React + Vite + Tailwind CSS v4.

    npm install
    npm run dev        # http://localhost:5173
    npm run build      # production build into dist/

Backend URL: `VITE_API_URL` (see `.env.example`). It must end with `/api`.
Locally it defaults to `http://localhost:5000/api`. In a production build there is **no** localhost fallback:
set `VITE_API_URL` in the hosting dashboard (Vercel) and redeploy whenever it changes, because Vite bakes it
into the build. Never put secrets in a `VITE_` variable: everything in it is public.

Routes: `/` website, `/employee` employee portal (overview, inventory, add stock, tape cutting, stock history),
`/admin` admin portal (dashboard, products, vendors, low stock, inventory, add stock, stock history with Excel export).

`vercel.json` rewrites every path to `index.html`, so deep links and page refreshes such as `/admin/products` work.

Website SEO/analytics variables (`VITE_SITE_URL`, `VITE_GA_MEASUREMENT_ID`, `VITE_GSC_VERIFICATION`) are optional build-time values:
see `../docs/SEO_AND_ANALYTICS.md`. Full project instructions are in the repository root `README.md`.
