import { Outlet } from 'react-router-dom'
import Navbar from '../website/components/Navbar'
import Footer from '../website/components/Footer'

// Company website shell. The dark theme is applied HERE (not on body/html),
// so the Employee and Admin portals keep their own white theme.
export default function WebsiteLayout() {
  return (
    <div className="mb-site min-h-svh overflow-x-clip bg-mb-black font-mb-sans text-mb-mist antialiased">
      <a
        href="#main"
        className="sr-only z-[60] bg-mb-white px-4 py-3 text-mb-black focus:not-sr-only focus:fixed focus:left-4 focus:top-4"
      >
        Skip to content
      </a>
      <Navbar />
      <main id="main">
        <Outlet />
      </main>
      <Footer />
    </div>
  )
}
