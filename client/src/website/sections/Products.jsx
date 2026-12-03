import { ArrowRight, ArrowUpRight } from 'lucide-react'
import { Container, SectionHeading } from '../components/ui.jsx'
import Reveal from '../components/Reveal.jsx'
import { products } from '../data/content.js'

export default function Products() {
  return (
    <section id="products" aria-labelledby="products-title" className="bg-mb-mist py-14 text-mb-black sm:py-16 lg:py-20">
      <Container>
        <Reveal className="flex flex-col justify-between gap-6 md:flex-row md:items-end">
          <SectionHeading
            tone="light"
            index="02"
            eyebrow="Products"
            title={<span id="products-title">Adhesive tape categories for automotive use.</span>}
            intro="Around 200 tape types, organised into the categories below. Contact us for availability of a specific tape."
          />
          <a
            href="#contact"
            className="group inline-flex min-h-11 items-center gap-2 self-start text-sm font-semibold text-mb-burgundy underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-mb-burgundy md:self-auto"
          >
            Ask about a specific tape
            <ArrowRight aria-hidden="true" className="size-4 transition-transform group-hover:translate-x-1" />
          </a>
        </Reveal>
      </Container>

      {/* Phones: one swipeable row of compact tiles. md+: a neat 3 x 2 grid. */}
      <Container className="mt-8 max-md:px-0">
        <Reveal
          delay={100}
          role="region"
          aria-label="Product categories, scrollable"
          tabIndex={0}
          className="relative overflow-x-auto scroll-pl-5 px-5 pb-6 pt-1 [scrollbar-width:none] focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-mb-burgundy md:overflow-visible md:px-0 md:pb-0 [&::-webkit-scrollbar]:hidden"
        >
          <ul className="flex w-max snap-x snap-mandatory gap-3 md:grid md:w-auto md:grid-cols-3 md:gap-5">
            {products.map((p, i) => (
              <li key={p.slug} id={`product-${p.slug}`} className="w-[16.5rem] shrink-0 snap-start sm:w-[18rem] md:w-auto">
                <article className="group flex h-full flex-col overflow-hidden rounded-2xl bg-mb-white shadow-[0_10px_28px_-14px_rgba(23,23,25,0.4)] ring-1 ring-mb-black/5 transition duration-300 motion-safe:hover:-translate-y-1 hover:shadow-[0_16px_34px_-14px_rgba(23,23,25,0.45)]">
                  <div className="relative overflow-hidden bg-mb-black">
                    <img
                      src={p.image.src}
                      width={p.image.width}
                      height={p.image.height}
                      alt={p.image.alt}
                      loading="lazy"
                      decoding="async"
                      className="aspect-[16/9] w-full object-cover transition-transform duration-500 motion-safe:group-hover:scale-[1.06]"
                    />
                    <span aria-hidden="true" className="absolute left-3 top-3 rounded-full bg-mb-black/70 px-2 py-0.5 font-mb-mono text-[10px] tracking-widest text-mb-white">
                      {String(i + 1).padStart(2, '0')}
                    </span>
                  </div>
                  <div className="flex flex-1 flex-col p-4">
                    <p className="font-mb-mono text-[10px] uppercase tracking-[0.14em] text-mb-steel">{p.uses.join(' · ')}</p>
                    <h3 className="mt-1.5 text-[15px] font-bold leading-snug tracking-tight">{p.name}</h3>
                    <p className="mt-1.5 line-clamp-2 flex-1 text-[13px] leading-relaxed text-mb-graphite">{p.description}</p>
                    <a
                      href="#contact"
                      className="mt-3 inline-flex min-h-9 items-center gap-1 self-start text-[13px] font-semibold text-mb-burgundy underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-mb-burgundy"
                    >
                      Enquire <span className="sr-only">about {p.name}</span>
                      <ArrowUpRight aria-hidden="true" className="size-3.5" />
                    </a>
                  </div>
                </article>
              </li>
            ))}
          </ul>
        </Reveal>
        <p aria-hidden="true" className="px-5 text-xs text-mb-graphite/70 md:hidden">Swipe to see all {products.length} categories →</p>
      </Container>
    </section>
  )
}
