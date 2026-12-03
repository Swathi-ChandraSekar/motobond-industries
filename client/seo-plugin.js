// Build-time SEO / analytics wiring. Reads three OPTIONAL variables (set them in Vercel or client/.env):
//   VITE_SITE_URL            https://your-real-domain  (origin only, no trailing path)
//   VITE_GA_MEASUREMENT_ID   Google Analytics 4 ID, looks like G-XXXXXXXXXX
//   VITE_GSC_VERIFICATION    Search Console "HTML tag" verification token (the content="..." value only)
// Nothing is invented: if a variable is missing or malformed the matching tags are simply left out.
import fs from 'node:fs'
import path from 'node:path'

const SITE_BLOCK = /[ \t]*<!-- seo:site-url:start -->[\s\S]*?<!-- seo:site-url:end -->\r?\n?/
const NAME = 'Motobond Industries'

export default function seoPlugin(env = {}) {
  const raw = (env.VITE_SITE_URL || '').trim().replace(/\/+$/, '')
  const siteUrl = /^https?:\/\/[^\s/?#]+$/.test(raw) ? raw : ''
  const ga = /^G-[A-Z0-9]{4,}$/.test((env.VITE_GA_MEASUREMENT_ID || '').trim()) ? env.VITE_GA_MEASUREMENT_ID.trim() : ''
  const gsc = /^[\w-]{10,}$/.test((env.VITE_GSC_VERIFICATION || '').trim()) ? env.VITE_GSC_VERIFICATION.trim() : ''
  let outDir = 'dist'
  let isBuild = false

  return {
    name: 'motobond-seo',
    configResolved(cfg) {
      outDir = path.resolve(cfg.root, cfg.build.outDir)
      isBuild = cfg.command === 'build'
      if (isBuild && !siteUrl) {
        console.warn('\n[seo] VITE_SITE_URL is not set: canonical, og:url, og:image, JSON-LD and sitemap.xml are omitted. Set it before launch (see README).\n')
      }
    },
    transformIndexHtml(html) {
      const tags = []
      if (gsc) tags.push(`<meta name="google-site-verification" content="${gsc}" />`)
      if (isBuild && ga) {
        tags.push(
          `<script async src="https://www.googletagmanager.com/gtag/js?id=${ga}"></script>`,
          `<script>window.dataLayer=window.dataLayer||[];function gtag(){dataLayer.push(arguments)}gtag('js',new Date());gtag('config','${ga}');</script>`,
        )
      }
      if (siteUrl) {
        const ld = { '@context': 'https://schema.org', '@type': 'Organization', name: NAME, url: siteUrl, logo: `${siteUrl}/favicon.png` }
        tags.push(`<script type="application/ld+json">${JSON.stringify(ld)}</script>`)
        html = html.replaceAll('__SITE_URL__', siteUrl)
      } else {
        html = html.replace(SITE_BLOCK, '')
      }
      return tags.length ? html.replace('</head>', `    ${tags.join('\n    ')}\n  </head>`) : html
    },
    closeBundle() {
      if (!isBuild) return
      const robots = path.join(outDir, 'robots.txt')
      const sitemap = path.join(outDir, 'sitemap.xml')
      if (siteUrl) {
        for (const f of [robots, sitemap]) if (fs.existsSync(f)) fs.writeFileSync(f, fs.readFileSync(f, 'utf8').replaceAll('__SITE_URL__', siteUrl))
      } else {
        if (fs.existsSync(robots)) fs.writeFileSync(robots, fs.readFileSync(robots, 'utf8').split('\n').filter((l) => !l.includes('__SITE_URL__')).join('\n'))
        if (fs.existsSync(sitemap)) fs.rmSync(sitemap) // a sitemap needs absolute URLs; never ship placeholders
      }
    },
  }
}
