import { Check } from 'lucide-react'
import { Container, SectionHeading } from '../components/ui.jsx'
import Reveal from '../components/Reveal.jsx'
import { aboutPoints } from '../data/content.js'
import { images } from '../data/images.js'

export default function About() {
  const img = images.about
  return (
    <section id="about" aria-labelledby="about-title" className="py-14 sm:py-16 lg:py-20">
      <Container className="grid items-center gap-8 sm:gap-10 lg:grid-cols-[1.1fr_0.9fr] lg:gap-16">
        <Reveal>
          <SectionHeading
            index="01"
            eyebrow="About the company"
            title={<span id="about-title">A focused supplier of adhesive tape for automotive applications.</span>}
          />
          <div className="mt-8 max-w-2xl space-y-5 text-base leading-relaxed text-mb-mist/75 sm:text-lg">
            <p>
              Motobond Industries supplies adhesive tape solutions to Tier 1 and Tier 2 automotive suppliers, with a range of around 200 tape types used in automotive branding and stickering.
            </p>
            <p>
              We buy in bulk from several vendors and manage stock roll by roll, so we know what is on the shelf and how much of each roll remains.
            </p>
          </div>
          <ul className="mt-10 max-w-2xl divide-y divide-mb-graphite border-y border-mb-graphite">
            {aboutPoints.map((p) => (
              <li key={p} className="flex items-start gap-4 py-4 text-mb-mist">
                <Check aria-hidden="true" className="mt-0.5 size-5 shrink-0 text-mb-mist/60" />
                <span>{p}</span>
              </li>
            ))}
          </ul>
        </Reveal>
        {/* Crop: the tape sits low in the source photo (empty backdrop above), so frame the lower part.
            Phones/tablets get a landscape crop; desktop a portrait one beside the text. */}
        <Reveal delay={120} className="group relative w-full">
          <div className="overflow-hidden bg-mb-graphite">
            <img
              src={img.src}
              width={img.width}
              height={img.height}
              alt={img.alt}
              loading="lazy"
              decoding="async"
              className="aspect-[4/3] w-full object-cover object-[50%_82%] transition-transform duration-700 ease-out motion-safe:group-hover:scale-105 sm:aspect-[16/10] lg:aspect-[4/5] lg:object-[50%_88%]"
            />
          </div>
          <span aria-hidden="true" className="absolute -bottom-px left-0 h-1.5 w-1/3 bg-mb-burgundy transition-[width] duration-500 group-hover:w-1/2" />
        </Reveal>
      </Container>
    </section>
  )
}
