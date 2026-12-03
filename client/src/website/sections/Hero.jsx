import { Button, Container } from '../components/ui.jsx'
import CountUp from '../components/CountUp.jsx'
import PortalChip from '../components/PortalChip.jsx'
import { ShieldCheck, Users } from 'lucide-react'
import { heroFacts } from '../data/content.js'
import { images } from '../data/images.js'

export default function Hero() {
  const img = images.hero
  return (
    <section id="home" aria-labelledby="hero-title" className="relative isolate overflow-hidden bg-mb-black">
      <img
        src={img.src}
        width={img.width}
        height={img.height}
        alt={img.alt}
        fetchPriority="high"
        decoding="async"
        className="mb-hero-img absolute inset-0 -z-20 h-full w-full object-cover object-[75%_center]"
      />
      {/* Overlay: solid on the text side, easing off towards the imagery */}
      <div aria-hidden="true" className="absolute inset-0 -z-10 bg-gradient-to-r from-mb-black via-mb-black/85 to-mb-black/25 max-lg:from-mb-black/90 max-lg:via-mb-black/80 max-lg:to-mb-black/60" />
      <div aria-hidden="true" className="absolute inset-x-0 bottom-0 -z-10 h-32 bg-gradient-to-t from-mb-black to-transparent" />

      <Container className="flex flex-col justify-center pb-10 pt-10 sm:pb-14 sm:pt-16 md:min-h-[min(40rem,calc(100svh-4.5rem))] lg:min-h-[calc(100svh-4.5rem)] lg:pt-20">
        <div className="max-w-3xl">
          <p className="mb-enter mb-4 flex items-center gap-3 font-mb-mono sm:mb-6 text-xs uppercase tracking-[0.2em] text-mb-mist/80">
            <span className="h-px w-8 bg-mb-burgundy" aria-hidden="true" />
            Motobond Industries
          </p>
          <h1 id="hero-title" style={{ "--mb-delay": "80ms" }} className="mb-enter text-balance text-[2.5rem] sm:text-6xl lg:text-7xl font-extrabold leading-[1.05] tracking-tight text-mb-white">
            Adhesive tape solutions for the automotive industry.
          </h1>
          <p style={{ "--mb-delay": "180ms" }} className="mb-enter mt-5 max-w-xl text-base leading-relaxed text-mb-mist/85 sm:mt-6 sm:text-lg">
            Bulk-sourced tape from multiple vendors, handled roll by roll and cut to your operational requirements for branding and stickering applications.
          </p>
          <div style={{ "--mb-delay": "280ms" }} className="mb-enter mt-7 flex flex-col gap-3 sm:mt-9 sm:flex-row">
            <Button href="#products" arrow>Explore Products</Button>
            <Button href="#contact" variant="secondary">Contact Us</Button>
          </div>
          {/* Phones: header has no room for portal links, so surface them here (md+ shows them in the header). */}
          <div style={{ "--mb-delay": "360ms" }} className="mb-enter mt-5 flex flex-wrap items-center gap-2 md:hidden">
            <span className="font-mb-mono text-[11px] uppercase tracking-[0.18em] text-mb-mist/60">Portals</span>
            <PortalChip to="/employee" icon={Users}>Employee Portal</PortalChip>
            <PortalChip to="/admin" icon={ShieldCheck}>Admin Portal</PortalChip>
          </div>
        </div>

        <dl style={{ "--mb-delay": "450ms" }} className="mb-enter mt-8 grid max-w-3xl grid-cols-3 gap-4 border-t border-mb-mist/20 pt-5 sm:mt-14 sm:gap-8 sm:pt-6">
          {heroFacts.map((f) => (
            <div key={f.label}>
              <dt className="sr-only">{f.label}</dt>
              <dd className="text-2xl font-bold text-mb-white sm:text-4xl"><CountUp to={f.value} prefix={f.prefix} suffix={f.suffix} /></dd>
              <p aria-hidden="true" className="mt-1 text-[13px] leading-snug text-mb-mist/70 sm:text-sm">{f.label}</p>
            </div>
          ))}
        </dl>
      </Container>
    </section>
  )
}
