import PortalLayout from './PortalLayout'
import { adminNav } from '../config/navigation'

export default function AdminLayout() {
  return (
    <PortalLayout
      items={adminNav}
      basePath="/admin"
      subtitle="Admin Portal"
      title="Admin Portal"
      badge="Admin"
      badgeClass="bg-primary-50 text-primary-700"
    />
  )
}
