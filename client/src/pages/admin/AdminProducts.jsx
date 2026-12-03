import { useState } from 'react'
import { FileSpreadsheet, Pencil, Plus, Power, RefreshCw, RotateCcw } from 'lucide-react'
import PageHeader from '../../components/common/PageHeader'
import SearchBar from '../../components/common/SearchBar'
import DataTable from '../../components/common/DataTable'
import StatusBadge from '../../components/common/StatusBadge'
import Button from '../../components/common/Button'
import ErrorState from '../../components/common/ErrorState'
import Drawer from '../../components/common/Drawer'
import ConfirmDialog from '../../components/common/ConfirmDialog'
import ProductForm from '../../components/admin/ProductForm'
import { inputClass, inputState } from '../../components/common/FormField'
import useApi from '../../hooks/useApi'
import useDebounce from '../../hooks/useDebounce'
import useExport from '../../hooks/useExport'
import { exportProducts } from '../../utils/excel/exports'
import { getProducts, updateProduct, deleteProduct } from '../../api/products'
import { formatCurrency, formatNumber } from '../../utils/format'
import { notify } from '../../utils/notify'

const STATUS_OPTIONS = [
  { value: 'true', label: 'Active' },
  { value: 'false', label: 'Inactive' },
  { value: '', label: 'All statuses' },
]

export default function AdminProducts() {
  const [search, setSearch] = useState('')
  const [category, setCategory] = useState('')
  const [isActive, setIsActive] = useState('true')
  const [editor, setEditor] = useState(null) // { product? } while the form drawer is open
  const [toDeactivate, setToDeactivate] = useState(null)
  const [busy, setBusy] = useState(false)
  const debounced = useDebounce(search.trim())
  const { exporting, run: runExport } = useExport()

  const { data, loading, error, reload } = useApi(
    () => getProducts({ ...(debounced ? { search: debounced } : {}), ...(category ? { category } : {}), ...(isActive ? { isActive } : {}) }),
    [debounced, category, isActive],
  )
  // Unfiltered list only to build the category dropdown / suggestions.
  const all = useApi(() => getProducts(), [])
  const categories = [...new Set((all.data?.data || []).map((p) => p.category))].sort((a, b) => a.localeCompare(b))

  const refreshAll = () => { reload(); all.reload() }

  const onSaved = () => { setEditor(null); refreshAll() }

  const reactivate = async (p) => {
    setBusy(true)
    try {
      await updateProduct(p._id, { isActive: true })
      notify.success(`${p.name} reactivated`)
      refreshAll()
    } catch (err) { notify.error(err) } finally { setBusy(false) }
  }

  const deactivate = async () => {
    setBusy(true)
    try {
      await deleteProduct(toDeactivate._id) // soft deactivate: rolls and history are kept
      notify.success(`${toDeactivate.name} deactivated`)
      setToDeactivate(null)
      refreshAll()
    } catch (err) { notify.error(err) } finally { setBusy(false) }
  }

  const columns = [
    {
      key: 'name', header: 'Product',
      render: (p) => (
        <div>
          <p className={`font-medium ${p.isActive ? 'text-slate-900' : 'text-slate-500'}`}>{p.name}</p>
          <p className="font-mono text-xs text-slate-500">{p.sku}{p.brand ? ` · ${p.brand}` : ''}</p>
        </div>
      ),
    },
    { key: 'category', header: 'Category', hideOnMobile: true },
    { key: 'size', header: 'Size', hideOnMobile: true, render: (p) => <span className="whitespace-nowrap">{p.width} mm × {p.thickness} mm × {formatNumber(p.standardRollLength)} m</span> },
    { key: 'purchasePrice', header: 'Purchase', align: 'right', hideOnMobile: true, render: (p) => formatCurrency(p.purchasePrice) },
    { key: 'sellingPrice', header: 'Selling', align: 'right', hideOnMobile: true, render: (p) => formatCurrency(p.sellingPrice) },
    { key: 'minimumStock', header: 'Min rolls', align: 'right', render: (p) => formatNumber(p.minimumStock) },
    { key: 'isActive', header: 'Status', render: (p) => <StatusBadge status={p.isActive ? 'active' : 'inactive'} /> },
    {
      key: 'actions', header: 'Actions', align: 'right',
      render: (p) => (
        <div className="flex justify-end gap-1" onClick={(e) => e.stopPropagation()}>
          <Button size="sm" variant="ghost" icon={Pencil} onClick={() => setEditor({ product: p })} aria-label={`Edit ${p.name}`}>Edit</Button>
          {p.isActive
            ? <Button size="sm" variant="ghost" icon={Power} onClick={() => setToDeactivate(p)} aria-label={`Deactivate ${p.name}`}>Deactivate</Button>
            : <Button size="sm" variant="ghost" icon={RotateCcw} disabled={busy} onClick={() => reactivate(p)} aria-label={`Reactivate ${p.name}`}>Reactivate</Button>}
        </div>
      ),
    },
  ]

  const filtered = debounced || category || isActive !== 'true'

  return (
    <>
      <PageHeader
        title="Products"
        description="Maintain tape specifications, prices and minimum stock levels."
        actions={
          <>
            <Button variant="secondary" icon={RefreshCw} onClick={refreshAll}>Refresh</Button>
            <Button variant="secondary" icon={FileSpreadsheet} loading={exporting} onClick={() => runExport(exportProducts)} title="Download every product as Motobond_Products.xlsx">
              {exporting ? 'Exporting…' : 'Export Products'}
            </Button>
            <Button variant="primary" icon={Plus} onClick={() => setEditor({})}>Add product</Button>
          </>
        }
      />

      <div className="mb-4 flex flex-col gap-3 lg:flex-row lg:items-center">
        <SearchBar value={search} onChange={setSearch} placeholder="Search by product name or SKU" className="lg:max-w-md" />
        <select value={category} onChange={(e) => setCategory(e.target.value)} aria-label="Filter by category" className={`${inputClass} ${inputState()} lg:w-52`}>
          <option value="">All categories</option>
          {categories.map((c) => <option key={c} value={c}>{c}</option>)}
        </select>
        <select value={isActive} onChange={(e) => setIsActive(e.target.value)} aria-label="Filter by status" className={`${inputClass} ${inputState()} lg:w-40`}>
          {STATUS_OPTIONS.map((o) => <option key={o.label} value={o.value}>{o.label}</option>)}
        </select>
        {data && <p className="text-sm text-slate-500 lg:ml-auto">{formatNumber(data.count)} products</p>}
      </div>

      {error ? (
        <ErrorState error={error} onRetry={reload} />
      ) : (
        <div className={loading && data ? 'opacity-60 transition-opacity' : ''}>
          <DataTable
            columns={columns} rows={data?.data} rowKey="_id" loading={loading && !data}
            onRowClick={(p) => setEditor({ product: p })}
            emptyTitle={filtered ? 'No products match your filters' : 'No products yet'}
            emptyDescription={filtered ? 'Try a different search, category or status.' : 'Add your first tape product to start tracking stock.'}
          />
        </div>
      )}

      <Drawer open={!!editor} onClose={() => setEditor(null)} title={editor?.product ? 'Edit product' : 'Add product'} subtitle={editor?.product?.sku}>
        {editor && <ProductForm key={editor.product?._id || 'new'} product={editor.product} categories={categories} onSaved={onSaved} onCancel={() => setEditor(null)} />}
      </Drawer>

      <ConfirmDialog
        open={!!toDeactivate} loading={busy} title="Deactivate this product?" confirmLabel="Deactivate"
        message={toDeactivate && `${toDeactivate.name} (${toDeactivate.sku}) will no longer be available for stock-in. Existing rolls and history are kept, and you can reactivate it any time.`}
        onConfirm={deactivate} onCancel={() => setToDeactivate(null)}
      />
    </>
  )
}
