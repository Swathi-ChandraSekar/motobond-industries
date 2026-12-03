import { useEffect, useRef, useState } from 'react'

const prefersReducedMotion = () =>
  typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches

/**
 * Fades and lifts its content in once, when it scrolls into view.
 * Reduced motion, or no IntersectionObserver: content is shown immediately, no animation.
 * `delay` (ms) staggers siblings. Styles live in index.css (.mb-reveal).
 */
export default function Reveal({ as: Tag = 'div', delay = 0, className = '', style, children, ...rest }) {
  const ref = useRef(null)
  const [shown, setShown] = useState(() => prefersReducedMotion() || typeof IntersectionObserver === 'undefined')

  useEffect(() => {
    if (shown) return undefined
    const el = ref.current
    const io = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setShown(true)
          io.disconnect()
        }
      },
      { threshold: 0.12, rootMargin: '0px 0px -6% 0px' },
    )
    io.observe(el)
    return () => io.disconnect()
  }, [shown])

  return (
    <Tag
      ref={ref}
      className={`mb-reveal ${shown ? 'is-in' : ''} ${className}`}
      style={{ ...style, '--mb-delay': `${delay}ms` }}
      {...rest}
    >
      {children}
    </Tag>
  )
}
