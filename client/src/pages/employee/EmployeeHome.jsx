import { Link } from 'react-router-dom'
import { Boxes, Layers, PackagePlus, Ruler, Scissors } from 'lucide-react'
import PageHeader from '../../components/common/PageHeader'
import StatCard from '../../components/common/StatCard'
import Button from '../../components/common/Button'
import Loader from '../../components/common/Loader'
import ErrorState from '../../components/common/ErrorState'
import MovementsTable from '../../components/inventory/MovementsTable'
import useApi from '../../hooks/useApi'
import { getDashboard } from '../../api/dashboard'
import { formatMetres, formatNumber } from '../../utils/format'

export default function EmployeeHome() {
  const { data, loading, error, reload } = useApi(() => getDashboard({ recentLimit: 8 }), [])
  const d = data?.data

  return (
    <>
      <PageHeader
        title="Employee Dashboard"
        description="Current stock position and the latest movements."
        actions={
          <>
            <Button as={Link} to="/employee/stock-in" variant="primary" icon={PackagePlus}>Stock In</Button>
            <Button as={Link} to="/employee/cutting" variant="accent" icon={Scissors}>Cut Tape</Button>
          </>
        }
      />

      {loading && <Loader label="Loading dashboard..." />}
      {error && <ErrorState error={error} onRetry={reload} />}

      {d && (
        <div className="space-y-6">
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
            <StatCard label="Active products" value={formatNumber(d.totalActiveProducts)} icon={Boxes} />
            <StatCard label="Available rolls" value={formatNumber(d.totalAvailableRolls)} icon={Layers} tone="accent" hint="Usable rolls only" />
            <StatCard label="Remaining length" value={formatMetres(d.totalUsableMetres)} icon={Ruler} hint="Across all usable rolls" />
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <Link to="/employee/stock-in" className="group flex items-center gap-4 rounded-xl border border-slate-200 bg-white p-5 transition-colors hover:border-primary-500">
              <span className="flex h-11 w-11 items-center justify-center rounded-lg bg-primary-50 text-primary-600"><PackagePlus className="h-6 w-6" /></span>
              <span>
                <span className="block font-semibold text-slate-900">Receive stock</span>
                <span className="text-sm text-slate-500">Record new rolls from a vendor</span>
              </span>
            </Link>
            <Link to="/employee/cutting" className="group flex items-center gap-4 rounded-xl border border-slate-200 bg-white p-5 transition-colors hover:border-accent-500">
              <span className="flex h-11 w-11 items-center justify-center rounded-lg bg-accent-50 text-accent-600"><Scissors className="h-6 w-6" /></span>
              <span>
                <span className="block font-semibold text-slate-900">Cut tape</span>
                <span className="text-sm text-slate-500">Deduct a cut length from a roll</span>
              </span>
            </Link>
          </div>

          <section>
            <div className="mb-3 flex items-center justify-between">
              <h2 className="text-base font-semibold text-slate-900">Recent stock movements</h2>
              <Link to="/employee/history" className="text-sm font-medium text-primary-600 hover:underline">View all</Link>
            </div>
            <MovementsTable rows={d.recentMovements} emptyDescription="Movements appear here after stock is received or cut." />
          </section>
        </div>
      )}
    </>
  )
}
