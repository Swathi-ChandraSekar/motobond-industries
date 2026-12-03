import { useState } from 'react'
import { Link } from 'react-router-dom'
import { PackagePlus, RefreshCw } from 'lucide-react'
import PageHeader from '../../components/common/PageHeader'
import SearchBar from '../../components/common/SearchBar'
import DataTable from '../../components/common/DataTable'
import StatusBadge from '../../components/common/StatusBadge'
import Button from '../../components/common/Button'
import ErrorState from '../../components/common/ErrorState'
import Drawer from '../../components/common/Drawer'
import Loader from '../../components/common/Loader'
import StatCard from '../../components/common/StatCard'
import { inputClass, inputState } from '../../components/common/FormField'
import useApi from '../../hooks/useApi'
import useDebounce from '../../hooks/useDebounce'
import { getInventory, getProductInventory } from '../../api/inventory'
import { formatDateTime, formatMetres, formatNumber } from '../../utils/format'

const stockStatus = (row) => (row.availableRolls === 0 ? 'out' : row.isLowStock ? 'low' : 'ok')

const productColumns = [
  {
    key: 'name', header: 'Product',
    render: (r) => (
      <div>
        <p className="font-medium text-slate-900">{r.name}</p>
        <p className="font-mono text-xs text-slate-500">{r.sku}</p>
      </div>
    ),
  },
  { key: 'category', header: 'Category', hideOnMobile: true },
  { key: 'availableRolls', header: 'Rolls', align: 'right', render: (r) => formatNumber(r.availableRolls) },
  { key: 'totalRemainingLength', header: 'Remaining', align: 'right', render: (r) => formatMetres(r.totalRemainingLength) },
  { key: 'status', header: 'Status', render: (r) => <StatusBadge status={stockStatus(r)} /> },
]

function RollProgress({ remaining, original }) {
  const pct = original > 0 ? Math.max(0, Math.min(100, (remaining / original) * 100)) : 0
  return (
    <div className="min-w-24">
      <p className="tabular-nums">{formatMetres(remaining)}</p>
      <div className="mt-1 h-1.5 w-full rounded-full bg-slate-100">
        <div className="h-1.5 rounded-full bg-accent-500" style={{ width: `${pct}%` }} />
      </div>
    </div>
  )
}

const rollColumns = [
  { key: 'rollId', header: 'Roll ID', render: (r) => <span className="font-mono text-xs">{r.rollId}</span> },
  { key: 'originalLength', header: 'Original', align: 'right', render: (r) => formatMetres(r.originalLength) },
  { key: 'remainingLength', header: 'Remaining', render: (r) => <RollProgress remaining={r.remainingLength} original={r.originalLength} /> },
  { key: 'vendorName', header: 'Vendor', render: (r) => r.vendorName || '-' },
  { key: 'status', header: 'Status', render: (r) => <StatusBadge status={r.status} /> },
  { key: 'receivedAt', header: 'Received', hideOnMobile: true, render: (r) => <span className="whitespace-nowrap">{formatDateTime(r.receivedAt)}</span> },
]

function RollDetails({ productId }) {
  const [status, setStatus] = useState('available')
  const { data, loading, error, reload } = useApi(() => getProductInventory(productId, { status }), [productId, status])
  const d = data?.data

  return (
    <div className="space-y-5">
      {d && (
        <div className="grid grid-cols-2 gap-3">
          <StatCard label="Available rolls" value={formatNumber(d.summary.availableRolls)} tone="accent" />
          <StatCard label="Remaining length" value={formatMetres(d.summary.totalRemainingLength)} />
        </div>
      )}
      {d && (
        <p className="text-sm text-slate-500">
          {[d.product.category, d.product.brand, d.product.width && `${d.product.width} mm wide`].filter(Boolean).join(' · ')}
        </p>
      )}
      <div className="flex items-center justify-between gap-3">
        <h3 className="text-sm font-semibold text-slate-900">Individual rolls</h3>
        <select value={status} onChange={(e) => setStatus(e.target.value)} aria-label="Filter rolls by status" className={`${inputClass} ${inputState()} w-40`}>
          <option value="available">Available</option>
          <option value="damaged">Damaged</option>
          <option value="exhausted">Exhausted</option>
          <option value="all">All</option>
        </select>
      </div>
      {loading && <Loader label="Loading rolls..." />}
      {error && <ErrorState error={error} onRetry={reload} />}
      {d && (
        <DataTable columns={rollColumns} rows={d.rolls} rowKey="id" emptyTitle="No rolls found" emptyDescription="No rolls match this status for the product." />
      )}
    </div>
  )
}

export default function EmployeeInventory() {
  const [search, setSearch] = useState('')
  const [selected, setSelected] = useState(null)
  const debounced = useDebounce(search.trim())
  const { data, loading, error, reload } = useApi(
    () => getInventory({ isActive: 'true', ...(debounced ? { search: debounced } : {}) }),
    [debounced],
  )

  return (
    <>
      <PageHeader
        title="Inventory"
        description="Available rolls and remaining length per product. Select a product to see each roll."
        actions={<Button variant="secondary" icon={RefreshCw} onClick={reload}>Refresh</Button>}
      />

      <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <SearchBar value={search} onChange={setSearch} placeholder="Search by product name or SKU" />
        {data && (
          <p className="text-sm text-slate-500">
            {formatNumber(data.count)} products · {formatNumber(data.totals.availableRolls)} rolls · {formatMetres(data.totals.totalRemainingLength)}
          </p>
        )}
      </div>

      {error ? (
        <ErrorState error={error} onRetry={reload} />
      ) : (
        <DataTable
          columns={productColumns}
          rows={data?.data}
          rowKey="productId"
          loading={loading && !data}
          onRowClick={setSelected}
          emptyTitle={debounced ? 'No products match your search' : 'No products yet'}
          emptyDescription={debounced ? 'Try a different name or SKU.' : 'Products added by an admin will appear here.'}
        />
      )}

      <Drawer open={!!selected} onClose={() => setSelected(null)} title={selected?.name} subtitle={selected?.sku}>
        {selected && (
          <>
            <RollDetails key={selected.productId} productId={selected.productId} />
            <div className="mt-6">
              <Button as={Link} to="/employee/stock-in" variant="secondary" icon={PackagePlus}>Receive stock</Button>
            </div>
          </>
        )}
      </Drawer>
    </>
  )
}
