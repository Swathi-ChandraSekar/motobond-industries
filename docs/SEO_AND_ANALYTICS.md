# SEO, Google Analytics and Search Console

## What is already in the project

| Item | Where | Status |
|---|---|---|
| Page title | `client/index.html` | "Motobond Industries \| Adhesive Tape Solutions for Automotive Applications" |
| Meta description | `client/index.html` | Present (about 160 characters) |
| Open Graph + Twitter card | `client/index.html` | Title, description, type, site name, image (1200x630, `public/og-image.jpg`) and alt text |
| Canonical, `og:url`, `og:image` URL, Organization JSON-LD | built from `VITE_SITE_URL` | Added only when you set your real domain |
| `robots.txt` | `client/public/robots.txt` | Allows the website, disallows `/admin` and `/employee`, adds the Sitemap line when the domain is set |
| `sitemap.xml` | `client/public/sitemap.xml` | Published only when the domain is set (a sitemap needs absolute URLs) |
| Per-route titles + `noindex` for portals and 404 | `client/src/website/components/RouteMeta.jsx`, `vercel.json` | Done (`X-Robots-Tag` header and meta robots) |
| Analytics / verification tags | `client/seo-plugin.js` | Injected at build time from environment variables |

**Nothing here contains a real domain, analytics ID or verification code.** If a variable is not set, the matching tags are left out rather than filled with a made-up value.

## URLs

The public website is one page with section anchors (`/#about`, `/#products`, `/#industries`, `/#capabilities`, `/#contact`). Those are readable but search engines treat them as the same page as `/`. The portal URLs are already clean (`/admin/products`, `/employee/stock-in`) but are deliberately not indexed.
If you later want each section to rank on its own, the next step is real routes (e.g. `/products`, `/about`) with their own titles, descriptions and sitemap entries. That is a larger change and was not made here.

Note: unknown paths show the site's "not found" page but the host returns HTTP 200 (single-page-app rewrite). The page is marked `noindex`, which is the usual mitigation.

## 1. Set your domain (do this first)

When you know your final public address, set in Vercel (Project > Settings > Environment Variables) and in `client/.env` for local production builds:

```
VITE_SITE_URL=https://<your-domain>
```

Origin only: no trailing slash, no path. Redeploy. Then check:

- View source of the live home page: `<link rel="canonical">`, `og:url`, `og:image` should show your domain.
- `https://<your-domain>/sitemap.xml` and `/robots.txt` load.
- Paste the URL into a social-card debugger (Facebook Sharing Debugger, LinkedIn Post Inspector) to see the preview image.

## 2. Google Analytics 4

1. <https://analytics.google.com> > Admin > Create > Account / Property (use the real business name and time zone).
2. Add a **Web** data stream with your domain. Copy the **Measurement ID** (`G-XXXXXXXXXX`).
3. In Vercel add `VITE_GA_MEASUREMENT_ID=<your ID>` and redeploy. The tag is added to production builds only (not `npm run dev`).
4. Verify: open the live site, then Analytics > Reports > Realtime should show your visit within a minute.

Privacy: depending on where your visitors are, analytics may require a cookie/consent notice and a privacy policy. This project does not include one; take legal advice for your situation.
The portals are inside the same single-page app, so they would also be measured. If you do not want internal usage counted, filter internal traffic in GA4 (Admin > Data streams > Configure tag settings > Define internal traffic) or exclude `/admin` and `/employee` in reports.

## 3. Google Search Console

1. <https://search.google.com/search-console> > Add property > **URL prefix** > your `https://<your-domain>/`.
2. Choose verification method **HTML tag**. Copy only the value inside `content="..."`.
3. In Vercel add `VITE_GSC_VERIFICATION=<that value>` and redeploy, then click Verify.
   (Alternative: DNS TXT record at your domain registrar, which needs no code change.)
4. Sitemaps > submit `sitemap.xml`.
5. URL Inspection > inspect `https://<your-domain>/` > Request indexing.
6. Later: check Pages (indexing problems) and Performance (queries and clicks).

## 4. Before launch checklist

- [ ] `VITE_SITE_URL` set and verified in page source
- [ ] Real phone number in `client/src/website/data/content.js` (currently a placeholder)
- [ ] Enquiry form connected to something that delivers messages
- [ ] Real product photography if you replace the illustrated images (keep `alt` text accurate)
- [ ] GA4 ID and Search Console token set (optional but recommended)
