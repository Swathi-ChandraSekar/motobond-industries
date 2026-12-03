// Single place to swap imagery. Replace the files in src/assets/images with licensed
// photography (keep the names, or edit the imports here) and everything updates.
import hero from '../../assets/images/hero.webp'
import about from '../../assets/images/about.webp'
import industries from '../../assets/images/industries.webp'
import doubleSided from '../../assets/images/product-double-sided.webp'
import singleSided from '../../assets/images/product-single-sided.webp'
import masking from '../../assets/images/product-masking.webp'
import branding from '../../assets/images/product-branding.webp'
import foam from '../../assets/images/product-foam.webp'
import specialty from '../../assets/images/product-specialty.webp'

export const images = {
  hero:       { src: hero, width: 1920, height: 1080, alt: 'Rolls of automotive adhesive tape in front of a vehicle body panel with a burgundy brand stripe' },
  about:      { src: about, width: 1000, height: 1250, alt: 'Stacked rolls of adhesive tape in black, burgundy and grey' },
  industries: { src: industries, width: 1000, height: 1250, alt: 'Adhesive tape rolls beside a vehicle body panel with a stripe and badge decal applied' },
  doubleSided:{ src: doubleSided, width: 900, height: 675, alt: 'Light-coloured double-sided adhesive tape rolls with a loose strip' },
  singleSided:{ src: singleSided, width: 900, height: 675, alt: 'Black and grey single-sided adhesive tape rolls' },
  masking:    { src: masking, width: 900, height: 675, alt: 'Stacked light masking tape rolls' },
  branding:   { src: branding, width: 900, height: 675, alt: 'Burgundy decal tape roll beside a body panel with a branded stripe' },
  foam:       { src: foam, width: 900, height: 675, alt: 'Thick grey foam mounting tape rolls' },
  specialty:  { src: specialty, width: 900, height: 675, alt: 'Assorted specialty adhesive tape rolls in several colours' },
}
