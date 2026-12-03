import { useState } from 'react'
import { Outlet, useLocation } from 'react-router-dom'
import Sidebar from '../components/layout/Sidebar'
import PortalTopbar from '../components/layout/PortalTopbar'

// Shared shell for Employee and Admin portals (light theme, sidebar + topbar).
export default function PortalLayout({ items, basePath, title, badge, badgeClass, subtitle }) {
  const [openPath, setOpenPath] = useState(null)
  const { pathname } = useLocation()
  // The drawer is open only for the page it was opened on, so navigating closes it.
  const open = openPath === pathname
  const closeMenu = () => setOpenPath(null)

  return (
    <div className="min-h-screen bg-slate-50">
      <Sidebar items={items} basePath={basePath} subtitle={subtitle} open={open} onClose={closeMenu} />
      <div className="lg:pl-64">
        <PortalTopbar homePath={basePath} title={title} badge={badge} badgeClass={badgeClass} onMenu={() => setOpenPath(pathname)} />
        <main className="mx-auto max-w-7xl p-4 sm:p-6"><Outlet /></main>
      </div>
    </div>
  )
}
