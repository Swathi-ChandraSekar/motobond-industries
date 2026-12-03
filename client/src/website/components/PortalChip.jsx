import { Link } from 'react-router-dom'
import { focusRing } from '../utils/classes.js'

// Subtle outlined, semi-transparent link to an internal portal (not a solid button).
export default function PortalChip({ to, icon: Icon, onClick, className = '', children }) {
  return (
    <Link
      to={to}
      onClick={onClick}
      className={`inline-flex min-h-9 items-center gap-1.5 rounded-full border border-mb-mist/25 bg-mb-white/5 px-3.5 text-xs font-medium text-mb-mist/90 backdrop-blur-sm transition-colors duration-200 hover:border-mb-mist/60 hover:bg-mb-white/10 hover:text-mb-white ${focusRing} ${className}`}
    >
      {Icon && <Icon aria-hidden="true" className="size-3.5 opacity-80" />}
      {children}
    </Link>
  )
}
