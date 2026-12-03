import Hero from '../../website/sections/Hero'
import About from '../../website/sections/About'
import Products from '../../website/sections/Products'
import Industries from '../../website/sections/Industries'
import Capabilities from '../../website/sections/Capabilities'
import Contact from '../../website/sections/Contact'

// Company landing page (route "/"). Wrapped by layouts/WebsiteLayout.
export default function HomePage() {
  return (
    <>
      <Hero />
      <About />
      <Products />
      <Industries />
      <Capabilities />
      <Contact />
    </>
  )
}
