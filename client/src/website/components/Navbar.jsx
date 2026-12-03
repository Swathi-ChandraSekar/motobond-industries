import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { Menu, ShieldCheck, Users, X } from 'lucide-react'
import Logo from './Logo.jsx'
import PortalChip from './PortalChip.jsx'
import { Button, Container } from './ui.jsx'
import { focusRing } from '../utils/classes.js'
import { navLinks } from '../data/content.js'
import useActiveSection from '../hooks/useActiveSection.js'

const ids = navLinks.map((l) => l.id)

export default function Navbar() {
  const [open, setOpen] = useState(false)
  const [scrolled, setScrolled] = useState(() => typeof window !== 'undefined' && window.scrollY > 8)
  const active = useActiveSection(ids)
  const close = () => setOpen(false)

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 8)
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => window.removeEventListener('scroll', onScroll)
  }, [])

  // While open: Escape closes, and so does growing to desktop width. Nothing locks page scroll.
  useEffect(() => {
    if (!open) return undefined
    const onKey = (e) => e.key === 'Escape' && setOpen(false)
    const mq = window.matchMedia('(min-width: 1280px)')
    const onChange = (e) => e.matches && setOpen(false)
    window.addEventListener('keydown', onKey)
    mq.addEventListener('change', onChange)
    return () => {
      window.removeEventListener('keydown', onKey)
      mq.removeEventListener('change', onChange)
    }
  }, [open])

  return (
    <header
      className={`sticky top-0 z-50 bg-mb-black transition-colors duration-200 ${scrolled || open ? 'border-b border-mb-graphite' : 'border-b border-transparent'}`}
    >
      <Container className="flex h-[4.5rem] items-center justify-between gap-3">
        <Logo />

        <nav aria-label="Primary" className="hidden xl:block">
          <ul className="flex items-center gap-1">
            {navLinks.map((link) => {
              const current = active === link.id
              return (
                <li key={link.id}>
                  <a
                    href={`#${link.id}`}
                    aria-current={current ? 'true' : undefined}
                    className={`relative block px-4 py-2 text-sm font-medium transition-colors duration-200 ${
                      current ? 'text-mb-white' : 'text-mb-mist/70 hover:text-mb-white'
                    } ${focusRing}`}
                  >
                    {link.label}
                    <span
                      aria-hidden="true"
                      className={`absolute inset-x-4 -bottom-0.5 h-0.5 origin-left bg-mb-burgundy transition-transform duration-200 ${current ? 'scale-x-100' : 'scale-x-0'}`}
                    />
                  </a>
                </li>
              )
            })}
          </ul>
        </nav>

        <div className="flex items-center gap-2">
          {/* Portal access, visible without opening the menu (phones get the same chips in the hero). */}
          <div className="mr-1 hidden items-center gap-2 md:flex" aria-label="Internal portals" role="group">
            <PortalChip to="/employee" icon={Users}>Employee Portal</PortalChip>
            <PortalChip to="/admin" icon={ShieldCheck}>Admin Portal</PortalChip>
          </div>
          <Button href="#contact" className="min-h-11 px-5">
            Enquiry
          </Button>
          <button
            type="button"
            onClick={() => setOpen((v) => !v)}
            aria-expanded={open}
            aria-controls="mobile-menu"
            aria-label={open ? 'Close menu' : 'Open menu'}
            className={`grid size-11 place-items-center text-mb-white transition-colors hover:bg-mb-graphite xl:hidden ${focusRing}`}
          >
            {open ? <X aria-hidden="true" className="size-6" /> : <Menu aria-hidden="true" className="size-6" />}
          </button>
        </div>
      </Container>

      {/* Tap outside the menu (on the dimmed page) to close it. */}
      {open && <div onClick={close} aria-hidden="true" className="fixed inset-x-0 bottom-0 top-[4.5rem] bg-mb-black/70 xl:hidden" />}

      <div
        id="mobile-menu"
        hidden={!open}
        className="absolute inset-x-0 top-full max-h-[calc(100svh-4.5rem)] overflow-y-auto border-b border-t border-mb-graphite bg-mb-black xl:hidden"
      >
        <Container className="pb-4 pt-2">
          <nav aria-label="Mobile">
            <ul>
              {navLinks.map((link) => (
                <li key={link.id} className="border-b border-mb-graphite">
                  <a
                    href={`#${link.id}`}
                    onClick={close}
                    aria-current={active === link.id ? 'true' : undefined}
                    className={`flex min-h-12 items-center justify-between py-3 text-base font-medium ${
                      active === link.id ? 'text-mb-white' : 'text-mb-mist/80'
                    } ${focusRing}`}
                  >
                    {link.label}
                    {active === link.id && <span aria-hidden="true" className="size-1.5 bg-mb-burgundy" />}
                  </a>
                </li>
              ))}
            </ul>
          </nav>
          <div className="mt-2 flex flex-col pt-2">
            <p className="py-2 font-mb-mono text-xs uppercase tracking-[0.2em] text-mb-mist/60">Internal portals</p>
            <Link to="/employee" onClick={close} className={`flex min-h-12 items-center text-base font-medium text-mb-mist/80 ${focusRing}`}>Employee Portal</Link>
            <Link to="/admin" onClick={close} className={`flex min-h-12 items-center text-base font-medium text-mb-mist/80 ${focusRing}`}>Admin Portal</Link>
          </div>
        </Container>
      </div>
    </header>
  )
}
