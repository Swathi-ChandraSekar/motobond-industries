import { useState } from 'react'
import DataTable from '../common/DataTable'
import StatusBadge from '../common/StatusBadge'
import StatCard from '../common/StatCard'
import Loader from '../common/Loader'
import ErrorState from '../common/ErrorState'
import useApi from '../../hooks/useApi'
import { getProductInventory } from '../../api/inventory'
import { formatDateTime, formatMetres, formatNumber } from '../../utils/format'

function RollProgress({ remaining, original, muted }) {
  const pct = original > 0 ? Math.max(0, Math.min(100, (remaining / original) * 100)) : 0
  return (
    <div className="min-w-24">
      <p className="tabular-nums">{formatMetres(remaining)}</p>
      <div className="mt-1 h-1.5 w-full rounded-full bg-slate-100">
        <div className={`h-1.5 rounded-full ${muted ? 'bg-slate-300' : 'bg-accent-500'}`} style={{ width: `${pct}%` }} />
      </div>
    </div>
  )
}

const columns = [
  { key: 'rollId', header: 'Roll ID', render: (r) => <span className="font-mono text-xs">{r.rollId}</span> },
  { key: 'vendorName', header: 'Vendor', render: (r) => r.vendorName || '-' },
  { key: 'originalLength', header: 'Original', align: 'right', render: (r) => formatMetres(r.originalLength) },
  { key: 'remainingLength', header: 'Remaining', render: (r) => <RollProgress remaining={r.remainingLength} original={r.originalLength} muted={!r.isUsable} /> },
  { key: 'status', header: 'Status', render: (r) => <StatusBadge status={r.status} /> },
  { key: 'receivedAt', header: 'Received', hideOnMobile: true, render: (r) => <span className="whitespace-nowrap">{formatDateTime(r.receivedAt)}</span> },
]

const TABS = [
  { value: 'all', label: 'All' },
  { value: 'available', label: 'Available' },
  { value: 'damaged', label: 'Damaged' },
  { value: 'exhausted', label: 'Exhausted' },
]

/**
 * Every roll of one product (all statuses) with per-status counts.
 * Loads once with status=all and filters in the browser, so tab counts are always exact.
 * Damaged and exhausted rolls are shown here but are never part of the usable totals.
 */
export default function RollsPanel({ productId }) {
  const [tab, setTab] = useState('all')
  const { data, loading, error, reload } = useApi(() => getProductInventory(productId, { status: 'all' }), [productId])
  const d = data?.data

  if (loading && !d) return <Loader label="Loading rolls..." />
  if (error) return <ErrorState error={error} onRetry={reload} />
  if (!d) return null

  const count = (s) => (s === 'all' ? d.rolls.length : d.rolls.filter((r) => r.status === s).length)
  const rows = tab === 'all' ? d.rolls : d.rolls.filter((r) => r.status === tab)

  return (
    <div className="space-y-5">
      <p className="text-sm text-slate-500">
        {[d.product.category, d.product.brand, d.product.width && `${d.product.width} mm wide`, d.product.thickness && `${d.product.thickness} mm thick`].filter(Boolean).join(' · ')}
      </p>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
        <StatCard label="Usable rolls" value={formatNumber(d.summary.availableRolls)} tone="accent" hint={d.summary.isLowStock ? `Below minimum of ${d.product.minimumStock}` : `Minimum: ${d.product.minimumStock}`} />
        <StatCard label="Usable length" value={formatMetres(d.summary.totalRemainingLength)} />
        <StatCard label="Stock value" value={new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 }).format(d.summary.stockValue)} />
      </div>

      <div className="flex flex-wrap gap-2" role="tablist" aria-label="Filter rolls by status">
        {TABS.map((t) => (
          <button
            key={t.value} type="button" role="tab" aria-selected={tab === t.value} onClick={() => setTab(t.value)}
            className={`rounded-full border px-3 py-1 text-sm font-medium transition-colors ${tab === t.value ? 'border-primary-600 bg-primary-50 text-primary-700' : 'border-slate-300 bg-white text-slate-600 hover:bg-slate-50'}`}
          >
            {t.label} <span className="tabular-nums text-xs opacity-70">{count(t.value)}</span>
          </button>
        ))}
      </div>

      <DataTable
        columns={columns} rows={rows} rowKey="id"
        rowClassName={(r) => (r.isUsable ? '' : 'bg-slate-50/70 text-slate-400')}
        emptyTitle="No rolls found" emptyDescription={tab === 'all' ? 'No stock has been received for this product yet.' : `No ${tab} rolls for this product.`}
      />
    </div>
  )
}
