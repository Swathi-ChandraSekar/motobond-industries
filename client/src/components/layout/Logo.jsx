import { Link } from 'react-router-dom'
import { COMPANY_NAME } from '../../config/env'
import markOnLight from '../../assets/brand/logo-mark-on-light.webp'
import markOnDark from '../../assets/brand/logo-mark-on-dark.webp'

// Supplied brand mark, unaltered. Light surfaces (portals) use the burgundy-on-white version
// (multiply blends its near-white background into the surface); dark surfaces use white-on-burgundy.
export default function Logo({ to = '/', dark = false, subtitle }) {
  return (
    <Link to={to} className="flex items-center gap-2.5">
      <img
        src={dark ? markOnDark : markOnLight}
        width="96" height="96" alt="" aria-hidden="true"
        className={`h-10 w-10 shrink-0 ${dark ? '' : 'mix-blend-multiply'}`}
      />
      <span className="leading-tight">
        <span className={`block text-sm font-semibold tracking-wide ${dark ? 'text-white' : 'text-slate-900'}`}>{COMPANY_NAME}</span>
        {subtitle && <span className={`block text-xs ${dark ? 'text-ink-400' : 'text-slate-500'}`}>{subtitle}</span>}
      </span>
    </Link>
  )
}
