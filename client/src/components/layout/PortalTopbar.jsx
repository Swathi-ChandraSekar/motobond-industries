import { Link } from 'react-router-dom'
import { ArrowLeft, Globe, Menu } from 'lucide-react'

// homePath: the portal dashboard ("/employee" or "/admin"). Back arrow goes there; "Website" goes to "/".
export default function PortalTopbar({ title, badge, badgeClass, onMenu, homePath }) {
  return (
    <header className="sticky top-0 z-20 flex h-16 items-center gap-2 border-b border-slate-200 bg-white/90 px-4 backdrop-blur sm:gap-3 sm:px-6">
      <button className="rounded-lg p-2 text-slate-600 hover:bg-slate-100 lg:hidden" onClick={onMenu} aria-label="Open menu">
        <Menu className="h-5 w-5" />
      </button>
      <Link
        to={homePath}
        aria-label={`Back to ${title} dashboard`}
        title="Back to dashboard"
        className="-ml-1 rounded-lg p-1.5 text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-900"
      >
        <ArrowLeft className="h-4 w-4" />
      </Link>
      <h2 className="min-w-0 truncate whitespace-nowrap text-sm font-semibold text-slate-900">{title}</h2>
      <Link
        to="/"
        className="ml-auto inline-flex items-center gap-1 rounded-full border border-slate-200 px-2.5 py-1 text-xs font-medium text-slate-600 transition-colors hover:border-slate-300 hover:bg-slate-100 hover:text-slate-900"
      >
        <Globe className="hidden h-3.5 w-3.5 sm:block" aria-hidden />
        Website
      </Link>
      <span className={`rounded-full px-3 py-1 text-xs font-semibold ${badgeClass}`}>{badge}</span>
    </header>
  )
}
