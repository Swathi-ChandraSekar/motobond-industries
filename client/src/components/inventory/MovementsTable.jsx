import DataTable from '../common/DataTable'
import StatusBadge from '../common/StatusBadge'
import { formatDateTime, formatNumber } from '../../utils/format'

const qtyText = (m) => {
  const n = formatNumber(m.quantity)
  if (m.type === 'STOCK_IN') return <span className="font-medium text-emerald-700">+{n} m</span>
  if (m.type === 'CUT') return <span className="font-medium text-accent-700">&minus;{n} m</span>
  return <span className="font-medium text-slate-700">{n} m</span>
}

export const movementColumns = [
  { key: 'createdAt', header: 'Date & time', render: (m) => <span className="whitespace-nowrap">{formatDateTime(m.createdAt)}</span> },
  { key: 'type', header: 'Type', render: (m) => <StatusBadge status={m.type} /> },
  {
    key: 'productName', header: 'Product',
    render: (m) => (
      <div>
        <p className="font-medium text-slate-900">{m.productName || '-'}</p>
        {m.sku && <p className="text-xs text-slate-500">{m.sku}</p>}
      </div>
    ),
  },
  { key: 'rollId', header: 'Roll ID', render: (m) => <span className="font-mono text-xs">{m.rollId || '-'}</span> },
  { key: 'quantity', header: 'Metres', align: 'right', render: qtyText },
  { key: 'vendorName', header: 'Vendor', hideOnMobile: true, render: (m) => m.vendorName || '-' },
]

export default function MovementsTable({ rows, loading, emptyTitle = 'No stock movements yet', emptyDescription }) {
  return <DataTable columns={movementColumns} rows={rows} loading={loading} emptyTitle={emptyTitle} emptyDescription={emptyDescription} />
}
