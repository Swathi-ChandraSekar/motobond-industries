import { useEffect, useRef, useState } from 'react'

const prefersReducedMotion = () =>
  typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches

/**
 * Counts from 0 up to `to` once, when scrolled into view, easing out, then stops exactly at `to`.
 * With reduced motion it renders the final value immediately. Screen readers get the final value only.
 */
export default function CountUp({ to, prefix = '', suffix = '', duration = 1600 }) {
  const ref = useRef(null)
  const [reduced] = useState(prefersReducedMotion)
  const [n, setN] = useState(reduced ? to : 0)

  useEffect(() => {
    if (reduced) return undefined
    const el = ref.current
    let raf = 0
    const run = () => {
      let start
      const tick = (now) => {
        start ??= now
        const p = Math.min((now - start) / duration, 1)
        setN(Math.round(to * (1 - Math.pow(1 - p, 3))))
        if (p < 1) raf = requestAnimationFrame(tick)
      }
      raf = requestAnimationFrame(tick)
    }
    const io = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          io.disconnect()
          run()
        }
      },
      { threshold: 0.4 },
    )
    io.observe(el)
    return () => {
      io.disconnect()
      cancelAnimationFrame(raf)
    }
  }, [to, duration, reduced])

  return (
    <span ref={ref}>
      <span className="sr-only">{prefix}{to}{suffix}</span>
      <span aria-hidden="true" className="tabular-nums">{prefix}{n}{suffix}</span>
    </span>
  )
}
