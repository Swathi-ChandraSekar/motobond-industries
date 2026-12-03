import { images } from './images.js'

export const COMPANY = 'Motobond Industries'
export const SUPPORT_EMAIL = 'customer.support@moto.gmail.com'

// Company contact details as supplied by the client. Email is the supplied customer-support address.
export const contact = {
  company: { label: 'Company', value: COMPANY },
  address: { label: 'Address', value: 'Ambattur Industrial Estate, Chennai, Tamil Nadu, India' },
  phone:   { label: 'Contact number', value: '1234567' },
  email:   { label: 'Customer support', value: SUPPORT_EMAIL },
  days:    { label: 'Working days', value: 'Monday to Sunday' },
  hours:   { label: 'Working hours', value: '7:00 AM – 9:00 PM' },
}

export const navLinks = [
  { id: 'home', label: 'Home' },
  { id: 'about', label: 'About' },
  { id: 'products', label: 'Products' },
  { id: 'industries', label: 'Industries' },
  { id: 'capabilities', label: 'Capabilities' },
  { id: 'contact', label: 'Contact' },
]

// Numeric values animate (CountUp). Figures come from the PRD: ~200 tape types, Tier 1 + Tier 2
// customers, and the rule that every roll has a unique ID with its own remaining length.
export const heroFacts = [
  { prefix: '~', value: 200, label: 'tape types handled' },
  { value: 2, label: 'supplier tiers served: Tier 1 & Tier 2' },
  { value: 100, suffix: '%', label: 'of rolls tracked individually' },
]

export const aboutPoints = [
  'Tapes sourced in bulk from multiple vendors',
  'Every roll tracked individually, including remaining length',
  'Supplied to Tier 1 and Tier 2 automotive suppliers',
]

// Category names and descriptions are intentionally general: no sizes, ratings or
// performance claims. Confirm the final category list with the client.
export const products = [
  {
    slug: 'double-sided',
    name: 'Double-Sided Tapes',
    description: 'Concealed bonding and mounting where a clean joint between two surfaces is needed.',
    uses: ['Bonding', 'Mounting', 'Trim'],
    image: images.doubleSided,
  },
  {
    slug: 'single-sided',
    name: 'Single-Sided Adhesive Tapes',
    description: 'Everyday adhesive tapes for holding, sealing and securing components during assembly.',
    uses: ['Securing', 'Sealing', 'Assembly'],
    image: images.singleSided,
  },
  {
    slug: 'masking-protection',
    name: 'Masking & Protection Tapes',
    description: 'Temporary masking and surface protection through finishing, handling and transit.',
    uses: ['Masking', 'Surface protection'],
    image: images.masking,
  },
  {
    slug: 'branding-decal',
    name: 'Branding & Decal Tapes',
    description: 'Tapes for badges, logos, stripes and graphics applied to vehicle surfaces.',
    uses: ['Badges', 'Stripes', 'Graphics'],
    image: images.branding,
  },
  {
    slug: 'foam-mounting',
    name: 'Foam & Mounting Tapes',
    description: 'Cushioned tapes for fixing parts where a gap or uneven surface needs to be bridged.',
    uses: ['Gap filling', 'Fixing'],
    image: images.foam,
  },
  {
    slug: 'specialty-custom',
    name: 'Specialty & Custom Tapes',
    description: 'Application-specific tapes sourced on request through our vendor network.',
    uses: ['On request', 'Sourced to need'],
    image: images.specialty,
  },
]

export const industries = [
  {
    title: 'Automotive industry',
    description: 'Adhesive tape supply for vehicle manufacturing and the operations around it.',
  },
  {
    title: 'Tier 1 automotive suppliers',
    description: 'Dependable roll and cut-length supply for suppliers working directly with vehicle manufacturers.',
  },
  {
    title: 'Tier 2 automotive suppliers',
    description: 'Material support for the suppliers that feed Tier 1 production lines.',
  },
  {
    title: 'Automotive branding & stickering',
    description: 'Tapes for badges, decals and surface graphics applied to automotive parts and vehicles.',
  },
]

export const capabilities = [
  {
    icon: 'Boxes',
    title: 'Bulk tape sourcing',
    description: 'We buy tape in bulk so production schedules are not held up by small, repeated orders.',
  },
  {
    icon: 'Network',
    title: 'Multiple vendor sourcing',
    description: 'A product can be purchased from more than one vendor, which keeps supply options open.',
  },
  {
    icon: 'Package',
    title: 'Roll-based inventory handling',
    description: 'Every roll is identified individually and its remaining length is tracked after each use.',
  },
  {
    icon: 'Scissors',
    title: 'Custom tape cutting',
    description: 'Tape is cut to the length your operation needs; the remainder returns to stock for later use.',
  },
  {
    icon: 'Warehouse',
    title: 'Material availability management',
    description: 'Stock levels and low-stock products are monitored so material is on hand when it is needed.',
  },
]
