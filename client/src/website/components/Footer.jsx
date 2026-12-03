import { Link } from 'react-router-dom'
import { Mail, MapPin, Phone } from 'lucide-react'
import Logo from './Logo.jsx'
import { Container } from './ui.jsx'
import { focusRing } from '../utils/classes.js'
import { COMPANY, contact, navLinks } from '../data/content.js'

const linkClass = `transition-colors hover:text-mb-white ${focusRing}`

// Compact footer: brand + address, one row of links, and company / customer-support contact details.
export default function Footer() {
  return (
    <footer className="border-t border-mb-graphite bg-mb-black">
      <Container className="py-8">
        <div className="grid items-start gap-6 lg:grid-cols-[1.1fr_1fr_1.3fr] lg:gap-10">
          <div>
            <Logo />
            <p className="mt-3 flex max-w-xs items-start gap-2 text-sm leading-relaxed text-mb-mist/70">
              <MapPin aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-mb-mist/60" />
              <span>{contact.address.value}</span>
            </p>
          </div>

          <nav aria-label="Footer navigation">
            <ul className="flex flex-wrap gap-x-5 gap-y-0.5 text-sm text-mb-mist/70">
              {navLinks.map((l) => (
                <li key={l.id}>
                  <a href={`#${l.id}`} className={`inline-flex min-h-9 items-center ${linkClass}`}>{l.label}</a>
                </li>
              ))}
            </ul>
          </nav>

          <section aria-labelledby="support-title" className="border-l-2 border-mb-burgundy pl-4">
            <p id="support-title" className="text-sm font-semibold text-mb-white">{COMPANY}</p>
            <ul className="mt-1.5 text-sm text-mb-mist/80">
              <li>
                <a href={`tel:${contact.phone.value.replace(/\s+/g, '')}`} className={`inline-flex min-h-9 items-center gap-2 ${linkClass}`}>
                  <Phone aria-hidden="true" className="size-4 shrink-0 text-mb-mist/60" />
                  {contact.phone.value}
                </a>
              </li>
              <li>
                <a href={`mailto:${contact.email.value}`} className={`inline-flex min-h-9 items-center gap-2 break-all ${linkClass}`}>
                  <Mail aria-hidden="true" className="size-4 shrink-0 text-mb-mist/60" />
                  <span><span className="text-mb-mist/60">Customer Support: </span>{contact.email.value}</span>
                </a>
              </li>
            </ul>
          </section>
        </div>

        <div className="mt-5 flex flex-col gap-1.5 border-t border-mb-graphite pt-4 text-xs text-mb-mist/60 sm:flex-row sm:items-center sm:justify-between">
          <p>© {new Date().getFullYear()} {COMPANY}. All rights reserved.</p>
          <p className="flex items-center gap-4">
            <span>Internal portals:</span>
            <Link to="/employee" className={`hover:text-mb-white ${focusRing}`}>Employee</Link>
            <Link to="/admin" className={`hover:text-mb-white ${focusRing}`}>Admin</Link>
          </p>
        </div>
      </Container>
    </footer>
  )
}
