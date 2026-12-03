import { useState } from 'react'
import { Link } from 'react-router-dom'
import { AlertTriangle, PackagePlus, RefreshCw } from 'lucide-react'
import PageHeader from '../../components/common/PageHeader'
import SearchBar from '../../components/common/SearchBar'
import DataTable from '../../components/common/DataTable'
import StatusBadge from '../../components/common/StatusBadge'
import Button from '../../components/common/Button'
import ErrorState from '../../components/common/ErrorState'
import Drawer from '../../components/common/Drawer'
import RollsPanel from '../../components/inventory/RollsPanel'
import { inputClass, inputState } from '../../components/common/FormField'
import useApi from '../../hooks/useApi'
import useDebounce from '../../hooks/useDebounce'
import { getInventory } from '../../api/inventory'
import { getProducts } from '../../api/products'
import { formatCurrency, formatMetres, formatNumber } from '../../utils/format'

const stockStatus = (r) => (!r.isActive ? 'inactive' : r.availableRolls === 0 && r.minimumStock > 0 ? 'out' : r.isLowStock ? 'low' : r.availableRolls === 0 ? 'out' : 'ok')

const columns = [
  {
    key: 'name', header: 'Product',
    render: (r) => (
      <div className="flex items-start gap-2">
        {r.isLowStock && <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-accent-600" aria-label="Low stock" />}
        <div>
          <p className="font-medium text-slate-900">{r.name}</p>
          <p className="font-mono text-xs text-slate-500">{r.sku}</p>
        </div>
      </div>
    ),
  },
  { key: 'category', header: 'Category', hideOnMobile: true },
  { key: 'availableRolls', header: 'Usable rolls', align: 'right', render: (r) => formatNumber(r.availableRolls) },
  { key: 'minimumStock', header: 'Min', align: 'right', hideOnMobile: true, render: (r) => formatNumber(r.minimumStock) },
  { key: 'totalRemainingLength', header: 'Remaining', align: 'right', render: (r) => formatMetres(r.totalRemainingLength) },
  { key: 'stockValue', header: 'Value', align: 'right', hideOnMobile: true, render: (r) => formatCurrency(r.stockValue) },
  { key: 'status', header: 'Status', render: (r) => <StatusBadge status={stockStatus(r)} /> },
]

const STATUS_OPTIONS = [
  { value: 'true', label: 'Active products' },
  { value: 'false', label: 'Inactive products' },
  { value: '', label: 'All products' },
]

export default function AdminInventory() {
  const [search, setSearch] = useState('')
  const [category, setCategory] = useState('')
  const [isActive, setIsActive] = useState('true')
  const [lowOnly, setLowOnly] = useState(false)
  const [selected, setSelected] = useState(null)
  const debounced = useDebounce(search.trim())

  const { data, loading, error, reload } = useApi(
    () => getInventory({ ...(debounced ? { search: debounced } : {}), ...(category ? { category } : {}), ...(isActive ? { isActive } : {}) }),
    [debounced, category, isActive],
  )
  const all = useApi(() => getProducts(), [])
  const categories = [...new Set((all.data?.data || []).map((p) => p.category))].sort((a, b) => a.localeCompare(b))

  const rows = data ? (lowOnly ? data.data.filter((r) => r.isLowStock) : data.data) : undefined
  const lowCount = data ? data.data.filter((r) => r.isLowStock).length : 0
  const filtered = debounced || category || lowOnly || isActive !== 'true'

  return (
    <>
      <PageHeader
        title="Inventory"
        description="Usable stock per product. Select a product to see every roll, including damaged and exhausted ones."
        actions={
          <>
            <Button variant="secondary" icon={RefreshCw} onClick={reload}>Refresh</Button>
            <Button as={Link} to="/admin/stock-in" variant="primary" icon={PackagePlus}>Stock In</Button>
          </>
        }
      />

      <div className="mb-4 flex flex-col gap-3 lg:flex-row lg:items-center">
        <SearchBar value={search} onChange={setSearch} placeholder="Search by product name or SKU" className="lg:max-w-md" />
        <select value={category} onChange={(e) => setCategory(e.target.value)} aria-label="Filter by category" className={`${inputClass} ${inputState()} lg:w-52`}>
          <option value="">All categories</option>
          {categories.map((c) => <option key={c} value={c}>{c}</option>)}
        </select>
        <select value={isActive} onChange={(e) => setIsActive(e.target.value)} aria-label="Filter by product status" className={`${inputClass} ${inputState()} lg:w-44`}>
          {STATUS_OPTIONS.map((o) => <option key={o.label} value={o.value}>{o.label}</option>)}
        </select>
        <label className="flex cursor-pointer items-center gap-2 text-sm text-slate-700">
          <input type="checkbox" checked={lowOnly} onChange={(e) => setLowOnly(e.target.checked)} className="h-4 w-4 rounded border-slate-300 text-accent-600 focus:ring-accent-500" />
          Low stock only{data ? ` (${lowCount})` : ''}
        </label>
      </div>

      {data && (
        <p className="mb-3 text-sm text-slate-500">
          {formatNumber(rows.length)} products · {formatNumber(data.totals.availableRolls)} usable rolls · {formatMetres(data.totals.totalRemainingLength)}
          {lowCount > 0 && <span className="ml-2 font-medium text-accent-700">{lowCount} below minimum</span>}
        </p>
      )}

      {error ? (
        <ErrorState error={error} onRetry={reload} />
      ) : (
        <div className={loading && data ? 'opacity-60 transition-opacity' : ''}>
          <DataTable
            columns={columns} rows={rows} rowKey="productId" loading={loading && !data} onRowClick={setSelected}
            rowClassName={(r) => (r.isLowStock ? 'bg-accent-50/60' : '')}
            emptyTitle={filtered ? 'No products match your filters' : 'No products yet'}
            emptyDescription={filtered ? 'Try a different search or clear a filter.' : 'Add products on the Products page first.'}
          />
        </div>
      )}

      <Drawer open={!!selected} onClose={() => setSelected(null)} title={selected?.name} subtitle={selected?.sku}>
        {selected && <RollsPanel key={selected.productId} productId={selected.productId} />}
      </Drawer>
    </>
  )
}
