import { useState } from 'react'
import { FileSpreadsheet, RefreshCw } from 'lucide-react'
import PageHeader from '../../components/common/PageHeader'
import SearchBar from '../../components/common/SearchBar'
import Button from '../../components/common/Button'
import ErrorState from '../../components/common/ErrorState'
import Pagination from '../../components/common/Pagination'
import MovementsTable from '../../components/inventory/MovementsTable'
import { inputClass, inputState } from '../../components/common/FormField'
import useApi from '../../hooks/useApi'
import useDebounce from '../../hooks/useDebounce'
import useExport from '../../hooks/useExport'
import { exportHistory } from '../../utils/excel/exports'
import { getTransactions } from '../../api/history'

const PAGE_SIZE = 20
const TYPES = [
  { value: '', label: 'All types' },
  { value: 'STOCK_IN', label: 'Stock in' },
  { value: 'CUT', label: 'Cut' },
  { value: 'ADJUSTMENT', label: 'Adjustment' },
]

// Date inputs are local calendar days; send exact instants so "today" means the user's today.
const dayStart = (d) => new Date(`${d}T00:00:00`).toISOString()
const dayEnd = (d) => new Date(`${d}T23:59:59.999`).toISOString()

// allowExport is passed only by the Admin route; the Employee route never shows the export button.
export default function EmployeeHistory({ allowExport = false }) {
  const [search, setSearch] = useState('')
  const [type, setType] = useState('')
  const [from, setFrom] = useState('')
  const [to, setTo] = useState('')
  const [page, setPage] = useState(1)
  const debouncedSearch = useDebounce(search.trim())
  const { exporting, run: runExport } = useExport()

  // Filters are applied by the backend; changing one returns to page 1.
  const change = (setter) => (value) => { setter(value); setPage(1) }

  const { data, loading, error, reload } = useApi(
    () => getTransactions({
      page,
      limit: PAGE_SIZE,
      ...(debouncedSearch ? { search: debouncedSearch } : {}),
      ...(type ? { type } : {}),
      ...(from ? { from: dayStart(from) } : {}),
      ...(to ? { to: dayEnd(to) } : {}),
    }),
    [page, debouncedSearch, type, from, to],
  )

  const filtered = search || type || from || to

  // Exports every record matching the current filters (all pages, not just the visible one).
  const exportFilters = () => ({
    ...(debouncedSearch ? { search: debouncedSearch } : {}),
    ...(type ? { type } : {}),
    ...(from ? { from: dayStart(from) } : {}),
    ...(to ? { to: dayEnd(to) } : {}),
  })

  return (
    <>
      <PageHeader
        title="Stock History"
        description="Every stock receipt and cut, with product, roll and time."
        actions={
          <>
            <Button variant="secondary" icon={RefreshCw} onClick={reload}>Refresh</Button>
            {allowExport && (
              <Button
                variant="secondary" icon={FileSpreadsheet} loading={exporting}
                onClick={() => runExport(() => exportHistory(exportFilters()))}
                title="Download all matching records (every page) as Motobond_Inventory_History.xlsx"
              >
                {exporting ? 'Exporting…' : 'Export History'}
              </Button>
            )}
          </>
        }
      />

      <div className="mb-4 flex flex-col gap-3 lg:flex-row lg:items-center">
        <SearchBar value={search} onChange={change(setSearch)} placeholder="Search product, SKU, roll ID, vendor or notes" className="lg:max-w-md" />
        <select value={type} onChange={(e) => change(setType)(e.target.value)} aria-label="Filter by type" className={`${inputClass} ${inputState()} lg:w-40`}>
          {TYPES.map((t) => <option key={t.value} value={t.value}>{t.label}</option>)}
        </select>
        <div className="flex items-center gap-2">
          <input type="date" value={from} max={to || undefined} onChange={(e) => change(setFrom)(e.target.value)} aria-label="From date" className={`${inputClass} ${inputState()}`} />
          <span className="text-slate-400">to</span>
          <input type="date" value={to} min={from || undefined} onChange={(e) => change(setTo)(e.target.value)} aria-label="To date" className={`${inputClass} ${inputState()}`} />
        </div>
        {filtered && (
          <Button variant="ghost" size="sm" onClick={() => { setSearch(''); setType(''); setFrom(''); setTo(''); setPage(1) }}>Clear</Button>
        )}
      </div>

      {error ? (
        <ErrorState error={error} onRetry={reload} />
      ) : (
        <>
          <div className={loading && data ? 'opacity-60 transition-opacity' : ''}>
            <MovementsTable
              rows={data?.data}
              loading={loading && !data}
              emptyTitle={filtered ? 'No movements match your filters' : 'No stock movements yet'}
              emptyDescription={filtered ? 'Try widening the search or dates.' : 'Movements appear after stock is received or cut.'}
            />
          </div>
          {data && <Pagination page={data.page} totalPages={data.totalPages} total={data.total} onChange={setPage} />}
        </>
      )}
    </>
  )
}
