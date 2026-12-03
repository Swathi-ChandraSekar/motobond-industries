import { useEffect } from 'react'
import { useLocation } from 'react-router-dom'

const BRAND = 'Motobond Industries'

// Per-route <title> and robots meta. Non-visual: it only edits document metadata, so the website and
// both portals keep their existing look. The home page keeps whatever index.html defines.
function metaFor(pathname) {
  if (pathname === '/' || pathname === '/index.html') return null
  if (pathname.startsWith('/employee')) return { title: `Employee Portal | ${BRAND}`, noindex: true }
  if (pathname.startsWith('/admin')) return { title: `Admin Portal | ${BRAND}`, noindex: true }
  return { title: `Page not found | ${BRAND}`, noindex: true }
}

export default function RouteMeta() {
  const { pathname } = useLocation()
  useEffect(() => {
    const original = { title: document.title }
    const robots = document.querySelector('meta[name="robots"]')
    original.robots = robots?.getAttribute('content')
    const meta = metaFor(pathname)
    if (meta) {
      document.title = meta.title
      robots?.setAttribute('content', 'noindex, nofollow')
    }
    return () => {
      document.title = original.title
      if (original.robots != null) robots?.setAttribute('content', original.robots)
    }
  }, [pathname])
  return null
}
