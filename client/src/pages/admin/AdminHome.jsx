import { Link } from 'react-router-dom'
import { AlertTriangle, Boxes, IndianRupee, Layers, PackagePlus, RefreshCw, Ruler, Truck } from 'lucide-react'
import PageHeader from '../../components/common/PageHeader'
import KpiTile from '../../components/common/KpiTile'
import Button from '../../components/common/Button'
import Loader from '../../components/common/Loader'
import ErrorState from '../../components/common/ErrorState'
import StatusBadge from '../../components/common/StatusBadge'
import MovementsTable from '../../components/inventory/MovementsTable'
import useApi from '../../hooks/useApi'
import { getDashboard } from '../../api/dashboard'
import { getVendors } from '../../api/vendors'
import { formatCurrency, formatMetres, formatNumber } from '../../utils/format'

const LOW_STOCK_PREVIEW = 5

function OverviewItem({ icon: Icon, label, value, hint, tone = 'primary' }) {
  const tones = { primary: 'bg-primary-50 text-primary-600', accent: 'bg-accent-50 text-accent-600' }
  return (
    <div className="flex items-center gap-3 px-4 py-3.5">
      <span className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg ${tones[tone]}`}><Icon className="h-4 w-4" aria-hidden /></span>
      <div className="min-w-0">
        <p className="text-xs font-medium text-slate-500">{label}</p>
        <p className="text-xl font-semibold tabular-nums text-slate-900">{value}</p>
        {hint && <p className="truncate text-[11px] text-slate-500" title={hint}>{hint}</p>}
      </div>
    </div>
  )
}

export default function AdminHome() {
  const dash = useApi(() => getDashboard({ recentLimit: 10 }), [])
  const vendors = useApi(() => getVendors(), [])
  const d = dash.data?.data
  const reload = () => { dash.reload(); vendors.reload() }

  return (
    <>
      <PageHeader
        title="Admin Dashboard"
        description="Stock position, low-stock alerts and the latest movements."
        actions={
          <>
            <Button variant="secondary" icon={RefreshCw} onClick={reload}>Refresh</Button>
            <Button as={Link} to="/admin/stock-in" variant="primary" icon={PackagePlus}>Stock In</Button>
          </>
        }
      />

      {dash.loading && !d && <Loader label="Loading dashboard..." />}
      {dash.error && <ErrorState error={dash.error} onRetry={reload} />}

      {d && (
        <div className="space-y-6">
          {/* Three compact KPI tiles in a row (2-up on phones, stock value full width). */}
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4">
            <KpiTile label="Available rolls" value={formatNumber(d.totalAvailableRolls)} icon={Layers} tone="accent" hint="Usable rolls only" />
            <KpiTile label="Remaining length" value={formatMetres(d.totalUsableMetres)} icon={Ruler} hint="Damaged and exhausted rolls excluded" />
            <KpiTile
              className="col-span-2 sm:col-span-1"
              label="Stock value" value={formatCurrency(d.totalStockValue)} icon={IndianRupee} tone="accent"
              hint={d.valuation?.basis === 'per_metre' ? 'Purchase price per metre × remaining length' : 'Purchase price per roll, pro-rated by remaining length'}
            />
          </div>

          {/* One wider card: stock overview (products, vendors, low-stock count). */}
          <section aria-label="Stock overview" className="grid divide-y divide-slate-100 rounded-xl border border-slate-200 bg-white sm:grid-cols-3 sm:divide-x sm:divide-y-0">
            <OverviewItem icon={Boxes} label="Active products" value={formatNumber(d.totalActiveProducts)} />
            <OverviewItem icon={Truck} label="Vendors" value={vendors.data ? formatNumber(vendors.data.count) : '-'} hint={vendors.error ? 'Could not load vendors' : undefined} />
            <OverviewItem
              icon={AlertTriangle} label="Low-stock products" value={formatNumber(d.lowStockCount)} tone={d.lowStockCount ? 'accent' : 'primary'}
              hint={d.lowStockCount ? 'Below their minimum stock' : 'All products are above minimum'}
            />
          </section>

          <section aria-labelledby="low-stock-title">
            <div className="mb-3 flex items-center justify-between">
              <h2 id="low-stock-title" className="text-base font-semibold text-slate-900">Low-stock alerts</h2>
              <Link to="/admin/low-stock" className="text-sm font-medium text-primary-600 hover:underline">View all</Link>
            </div>
            {d.lowStockProducts.length === 0 ? (
              <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">No low-stock products. Every product with a minimum is at or above it.</div>
            ) : (
              <ul className="divide-y divide-slate-100 rounded-xl border border-accent-200 bg-white">
                {d.lowStockProducts.slice(0, LOW_STOCK_PREVIEW).map((p) => (
                  <li key={p.productId} className="flex items-center justify-between gap-3 px-4 py-3">
                    <div className="min-w-0">
                      <p className="truncate font-medium text-slate-900">{p.name}</p>
                      <p className="font-mono text-xs text-slate-500">{p.sku}</p>
                    </div>
                    <div className="flex shrink-0 items-center gap-3 text-sm">
                      <span className="tabular-nums text-slate-600">{p.availableRolls} / {p.minimumStock} rolls</span>
                      <StatusBadge status={p.availableRolls === 0 ? 'out' : 'low'} />
                    </div>
                  </li>
                ))}
                {d.lowStockProducts.length > LOW_STOCK_PREVIEW && (
                  <li className="px-4 py-2 text-center text-xs text-slate-500">+ {d.lowStockProducts.length - LOW_STOCK_PREVIEW} more on the Low Stock page</li>
                )}
              </ul>
            )}
          </section>

          <section>
            <div className="mb-3 flex items-center justify-between">
              <h2 className="text-base font-semibold text-slate-900">Recent stock movements</h2>
              <Link to="/admin/history" className="text-sm font-medium text-primary-600 hover:underline">View all</Link>
            </div>
            <MovementsTable rows={d.recentMovements} emptyDescription="Movements appear here after stock is received or cut." />
          </section>
        </div>
      )}
    </>
  )
}
