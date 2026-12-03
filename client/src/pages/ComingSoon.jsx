import { useLocation } from 'react-router-dom'
import { Construction } from 'lucide-react'
import PageHeader from '../components/common/PageHeader'
import EmptyState from '../components/common/EmptyState'
import { adminNav, employeeNav } from '../config/navigation'

// Placeholder for portal pages that are built in later phases, so sidebar links never 404.
export default function ComingSoon() {
  const { pathname } = useLocation()
  const item = [...employeeNav, ...adminNav].find((n) => n.to === pathname)
  return (
    <>
      <PageHeader title={item?.label || 'Page'} />
      <EmptyState icon={Construction} title="This section is coming in a later phase" description="The foundation, routing and API services are ready for it." />
    </>
  )
}
