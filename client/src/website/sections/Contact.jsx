import { Building2, CalendarDays, Clock, Mail, MapPin, Phone } from 'lucide-react'
import { Container, ContactValue, SectionHeading } from '../components/ui.jsx'
import Reveal from '../components/Reveal.jsx'
import EnquiryForm from '../components/EnquiryForm.jsx'
import { contact } from '../data/content.js'

const rows = [
  { Icon: Building2, item: contact.company },
  { Icon: MapPin, item: contact.address },
  { Icon: Phone, item: contact.phone, type: 'tel' },
  { Icon: Mail, item: contact.email, type: 'mail' },
  { Icon: CalendarDays, item: contact.days },
  { Icon: Clock, item: contact.hours },
]

export default function Contact() {
  return (
    <section id="contact" aria-labelledby="contact-title" className="py-14 sm:py-16 lg:py-20">
      <Container className="grid gap-10 lg:grid-cols-[0.8fr_1.2fr] lg:gap-16">
        <Reveal>
          <SectionHeading
            index="05"
            eyebrow="Contact"
            title={<span id="contact-title">Send us your tape requirement.</span>}
            intro="Tell us what you need and we will get back to you."
          />
          <ul className="mt-8 grid gap-x-6 gap-y-5 sm:grid-cols-2 lg:grid-cols-1">
            {rows.map(({ Icon, item, type }) => (
              <li key={item.label} className="flex min-w-0 gap-4">
                <Icon aria-hidden="true" strokeWidth={1.5} className="mt-0.5 size-5 shrink-0 text-mb-mist/60" />
                <div className="min-w-0">
                  <p className="font-mb-mono text-xs uppercase tracking-[0.2em] text-mb-mist/60">{item.label}</p>
                  <p className="mt-1 break-words text-mb-mist"><ContactValue item={item} type={type} /></p>
                </div>
              </li>
            ))}
          </ul>
        </Reveal>
        <Reveal delay={120}><EnquiryForm /></Reveal>
      </Container>
    </section>
  )
}
