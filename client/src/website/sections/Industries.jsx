import { Container, SectionHeading } from '../components/ui.jsx'
import Reveal from '../components/Reveal.jsx'
import { industries } from '../data/content.js'
import { images } from '../data/images.js'

export default function Industries() {
  const img = images.industries
  return (
    <section id="industries" aria-labelledby="industries-title" className="py-14 sm:py-16 lg:py-20">
      <Container className="grid gap-10 lg:grid-cols-[0.8fr_1.2fr] lg:gap-16">
        <Reveal className="lg:sticky lg:top-28 lg:self-start">
          <SectionHeading
            index="03"
            eyebrow="Industries served"
            title={<span id="industries-title">Built around the automotive supply chain.</span>}
          />
          <div className="group mt-10 hidden overflow-hidden bg-mb-graphite lg:block">
            <img
              src={img.src}
              width={img.width}
              height={img.height}
              alt={img.alt}
              loading="lazy"
              decoding="async"
              className="aspect-[4/3] w-full object-cover object-[50%_80%] transition-transform duration-700 ease-out motion-safe:group-hover:scale-105"
            />
          </div>
        </Reveal>
        <Reveal as="ol" delay={100} className="border-t border-mb-graphite">
          {industries.map((item, i) => (
            <li key={item.title} className="group border-b border-mb-graphite py-6 transition-colors duration-200 hover:bg-mb-graphite/40 sm:px-4 lg:py-8">
              <div className="flex gap-6 sm:gap-10">
                <span aria-hidden="true" className="font-mb-mono text-sm text-mb-mist/60 transition-colors group-hover:text-mb-white">{String(i + 1).padStart(2, '0')}</span>
                <div>
                  <h3 className="text-2xl font-bold tracking-tight text-mb-white sm:text-3xl">{item.title}</h3>
                  <p className="mt-3 max-w-lg leading-relaxed text-mb-mist/75">{item.description}</p>
                  <span aria-hidden="true" className="mt-6 block h-0.5 w-8 bg-mb-burgundy transition-all duration-300 group-hover:w-20" />
                </div>
              </div>
            </li>
          ))}
        </Reveal>
      </Container>
    </section>
  )
}
