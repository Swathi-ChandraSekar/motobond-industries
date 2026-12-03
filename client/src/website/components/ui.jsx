import { ArrowRight } from 'lucide-react'
import { focusRing } from '../utils/classes.js'

export function Container({ className = '', children }) {
  return <div className={`mx-auto w-full max-w-7xl px-5 sm:px-8 lg:px-12 ${className}`}>{children}</div>
}

const variants = {
  primary: 'bg-mb-burgundy text-mb-white hover:brightness-125 motion-safe:hover:-translate-y-0.5 hover:shadow-[0_10px_24px_-10px_rgba(120,31,54,0.8)] motion-safe:active:translate-y-0 motion-safe:active:scale-[0.98]',
  secondary: 'border border-mb-mist/30 text-mb-white hover:border-mb-white hover:bg-mb-white/5 motion-safe:hover:-translate-y-0.5 motion-safe:active:translate-y-0 motion-safe:active:scale-[0.98]',
  dark: 'bg-mb-black text-mb-white hover:bg-mb-graphite motion-safe:hover:-translate-y-0.5 motion-safe:active:translate-y-0 motion-safe:active:scale-[0.98]',
}

/** Renders <a> when `href` is supplied, otherwise <button>. */
export function Button({ href, variant = 'primary', arrow = false, className = '', children, ...rest }) {
  const classes = `inline-flex min-h-12 items-center justify-center gap-2 px-6 text-sm font-semibold tracking-wide transition duration-200 ${variants[variant]} ${focusRing} ${className}`
  const content = (
    <>
      {children}
      {arrow && <ArrowRight aria-hidden="true" className="size-4 transition-transform duration-200 group-hover:translate-x-1" />}
    </>
  )
  if (href) {
    return (
      <a href={href} className={`group ${classes}`} {...rest}>
        {content}
      </a>
    )
  }
  return (
    <button className={`group ${classes}`} {...rest}>
      {content}
    </button>
  )
}

export function SectionHeading({ index, eyebrow, title, intro, tone = 'dark', className = '' }) {
  const light = tone === 'light'
  return (
    <div className={`max-w-3xl ${className}`}>
      <p className={`mb-5 flex items-center gap-3 font-mb-mono text-xs uppercase tracking-[0.2em] ${light ? 'text-mb-graphite' : 'text-mb-mist/70'}`}>
        <span className="h-px w-8 bg-mb-burgundy" aria-hidden="true" />
        <span aria-hidden="true">{index}</span>
        <span>{eyebrow}</span>
      </p>
      <h2 className={`text-balance text-3xl font-bold leading-[1.1] tracking-tight sm:text-4xl lg:text-5xl ${light ? 'text-mb-black' : 'text-mb-white'}`}>
        {title}
      </h2>
      {intro && (
        <p className={`mt-5 max-w-2xl text-base leading-relaxed sm:text-lg ${light ? 'text-mb-graphite' : 'text-mb-mist/75'}`}>{intro}</p>
      )}
    </div>
  )
}

/** Shows a contact value; placeholders are marked and never turned into tel:/mailto: links. */
export function ContactValue({ item, type }) {
  if (item.placeholder) {
    return <span className="border-b border-dashed border-mb-steel text-mb-mist/70">{item.value}</span>
  }
  const href = type === 'tel' ? `tel:${item.value.replace(/\s+/g, '')}` : type === 'mail' ? `mailto:${item.value}` : null
  return href ? (
    <a href={href} className={`hover:text-mb-white ${focusRing}`}>
      {item.value}
    </a>
  ) : (
    <span>{item.value}</span>
  )
}
