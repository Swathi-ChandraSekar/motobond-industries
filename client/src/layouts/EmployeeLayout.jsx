import PortalLayout from './PortalLayout'
import { employeeNav } from '../config/navigation'

export default function EmployeeLayout() {
  return (
    <PortalLayout
      items={employeeNav}
      basePath="/employee"
      subtitle="Employee Portal"
      title="Employee Portal"
      badge="Employee"
      badgeClass="bg-accent-50 text-accent-700"
    />
  )
}
