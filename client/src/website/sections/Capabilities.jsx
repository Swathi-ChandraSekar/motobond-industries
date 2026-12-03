import { ArrowRight, Boxes, Network, Package, Scissors, Warehouse } from 'lucide-react'
import { Container, SectionHeading } from '../components/ui.jsx'
import Reveal from '../components/Reveal.jsx'
import { focusRing } from '../utils/classes.js'
import { capabilities } from '../data/content.js'

const icons = { Boxes, Network, Package, Scissors, Warehouse }

export default function Capabilities() {
  return (
    <section id="capabilities" aria-labelledby="capabilities-title" className="bg-mb-graphite py-14 sm:py-16 lg:py-20">
      <Container>
        <Reveal>
        <SectionHeading
          index="04"
          eyebrow="Capabilities"
          title={<span id="capabilities-title">How we keep tape moving.</span>}
          intro="From purchasing to the cutting table, each step is managed so the right material is available in the length you need."
        />
        </Reveal>
        <Reveal as="ul" delay={100} className="mt-10 grid border-l border-t border-mb-steel/40 sm:grid-cols-2 lg:grid-cols-3">
          {capabilities.map((c) => {
            const Icon = icons[c.icon]
            return (
              <li key={c.title} className="group border-b border-r border-mb-steel/40 p-7 transition-colors duration-200 hover:bg-mb-black sm:p-8">
                <Icon aria-hidden="true" strokeWidth={1.5} className="size-8 text-mb-mist transition-colors group-hover:text-mb-white" />
                <h3 className="mt-8 text-xl font-bold tracking-tight text-mb-white">{c.title}</h3>
                <p className="mt-3 leading-relaxed text-mb-mist/75">{c.description}</p>
              </li>
            )
          })}
          <li className="flex flex-col justify-between border-b border-r border-mb-steel/40 bg-mb-burgundy p-7 sm:p-8">
            <h3 className="text-xl font-bold tracking-tight text-mb-white">Need a specific tape?</h3>
            <a href="#contact" className={`group mt-8 inline-flex min-h-11 items-center gap-2 self-start font-semibold text-mb-white underline-offset-4 hover:underline ${focusRing}`}>
              Talk to us
              <ArrowRight aria-hidden="true" className="size-4 transition-transform group-hover:translate-x-1" />
            </a>
          </li>
        </Reveal>
      </Container>
    </section>
  )
}
