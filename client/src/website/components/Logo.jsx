import { focusRing } from '../utils/classes.js'
import markOnDark from '../../assets/brand/logo-mark-on-dark.webp'

// Supplied brand mark (white M on burgundy) for dark backgrounds, shown unaltered at fixed aspect ratio.
export default function Logo({ href = '#home', className = '' }) {
  return (
    <a href={href} aria-label="Motobond Industries — home" className={`group flex items-center gap-3 ${focusRing} ${className}`}>
      <img src={markOnDark} width="96" height="96" alt="" aria-hidden="true" className="size-10 shrink-0" />
      <span className="flex flex-col leading-none">
        <span className="text-[17px] font-extrabold tracking-[0.16em] text-mb-white">MOTOBOND</span>
        <span className="mt-1 text-[10px] font-medium tracking-[0.42em] text-mb-mist/70">INDUSTRIES</span>
      </span>
    </a>
  )
}
