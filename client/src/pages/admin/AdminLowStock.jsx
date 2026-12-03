import { Link } from 'react-router-dom'
import { CheckCircle2, PackagePlus, RefreshCw } from 'lucide-react'
import PageHeader from '../../components/common/PageHeader'
import DataTable from '../../components/common/DataTable'
import StatusBadge from '../../components/common/StatusBadge'
import Button from '../../components/common/Button'
import ErrorState from '../../components/common/ErrorState'
import EmptyState from '../../components/common/EmptyState'
import useApi from '../../hooks/useApi'
import { getLowStock } from '../../api/inventory'
import { formatMetres, formatNumber } from '../../utils/format'

const columns = [
  { key: 'name', header: 'Product', render: (p) => (<div><p className="font-medium text-slate-900">{p.name}</p><p className="font-mono text-xs text-slate-500">{p.sku}</p></div>) },
  { key: 'category', header: 'Category', hideOnMobile: true },
  { key: 'availableRolls', header: 'Usable rolls', align: 'right', render: (p) => formatNumber(p.availableRolls) },
  { key: 'minimumStock', header: 'Minimum', align: 'right', render: (p) => formatNumber(p.minimumStock) },
  { key: 'shortfall', header: 'Shortfall', align: 'right', render: (p) => <span className="font-semibold text-accent-700">{formatNumber(p.shortfall)}</span> },
  { key: 'totalRemainingLength', header: 'Remaining', align: 'right', hideOnMobile: true, render: (p) => formatMetres(p.totalRemainingLength) },
  { key: 'status', header: 'Status', render: (p) => <StatusBadge status={p.availableRolls === 0 ? 'out' : 'low'} /> },
]

export default function AdminLowStock() {
  const { data, loading, error, reload } = useApi(() => getLowStock(), [])

  return (
    <>
      <PageHeader
        title="Low Stock"
        description="Active products with fewer usable rolls than their minimum stock level. Set minimums on the Products page."
        actions={
          <>
            <Button variant="secondary" icon={RefreshCw} onClick={reload}>Refresh</Button>
            <Button as={Link} to="/admin/stock-in" variant="primary" icon={PackagePlus}>Receive stock</Button>
          </>
        }
      />
      {error ? (
        <ErrorState error={error} onRetry={reload} />
      ) : data && data.count === 0 ? (
        <EmptyState icon={CheckCircle2} title="No low-stock products" description="Every active product with a minimum level is at or above it." />
      ) : (
        <>
          {data && <p className="mb-3 text-sm text-slate-500">{formatNumber(data.count)} products need restocking, largest shortfall first.</p>}
          <DataTable columns={columns} rows={data?.data} rowKey="productId" loading={loading && !data} rowClassName={() => 'bg-accent-50/40'} />
        </>
      )}
    </>
  )
}
