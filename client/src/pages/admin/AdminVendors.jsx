import { useState } from 'react'
import { Mail, MapPin, Pencil, Phone, Plus, RefreshCw, User } from 'lucide-react'
import PageHeader from '../../components/common/PageHeader'
import SearchBar from '../../components/common/SearchBar'
import DataTable from '../../components/common/DataTable'
import Button from '../../components/common/Button'
import ErrorState from '../../components/common/ErrorState'
import Drawer from '../../components/common/Drawer'
import Loader from '../../components/common/Loader'
import StatCard from '../../components/common/StatCard'
import VendorForm from '../../components/admin/VendorForm'
import MovementsTable from '../../components/inventory/MovementsTable'
import useApi from '../../hooks/useApi'
import useDebounce from '../../hooks/useDebounce'
import { getVendors, getVendorPurchases } from '../../api/vendors'
import { formatDateTime, formatMetres, formatNumber } from '../../utils/format'

const productColumns = [
  { key: 'name', header: 'Product', render: (p) => (<div><p className="font-medium text-slate-900">{p.name || '-'}</p><p className="font-mono text-xs text-slate-500">{p.sku}</p></div>) },
  { key: 'category', header: 'Category', hideOnMobile: true, render: (p) => p.category || '-' },
  { key: 'rolls', header: 'Rolls', align: 'right', render: (p) => formatNumber(p.rolls) },
  { key: 'totalLength', header: 'Total bought', align: 'right', render: (p) => formatMetres(p.totalLength) },
  { key: 'lastPurchasedAt', header: 'Last bought', hideOnMobile: true, render: (p) => <span className="whitespace-nowrap">{formatDateTime(p.lastPurchasedAt)}</span> },
]

function Contact({ icon: Icon, children }) {
  if (!children) return null
  return <p className="flex items-start gap-2 text-sm text-slate-600"><Icon className="mt-0.5 h-4 w-4 shrink-0 text-slate-400" aria-hidden />{children}</p>
}

function VendorDetails({ vendorId, onEdit }) {
  const { data, loading, error, reload } = useApi(() => getVendorPurchases(vendorId), [vendorId])
  const d = data?.data
  if (loading && !d) return <Loader label="Loading vendor..." />
  if (error) return <ErrorState error={error} onRetry={reload} />
  if (!d) return null
  const { vendor, summary } = d

  return (
    <div className="space-y-6">
      <section className="rounded-xl border border-slate-200 bg-white p-4">
        <div className="flex items-start justify-between gap-3">
          <h3 className="text-sm font-semibold text-slate-900">Contact details</h3>
          <Button size="sm" variant="secondary" icon={Pencil} onClick={() => onEdit(vendor)}>Edit</Button>
        </div>
        <div className="mt-3 space-y-2">
          <Contact icon={User}>{vendor.contactPerson}</Contact>
          <Contact icon={Phone}>{vendor.phone}</Contact>
          <Contact icon={Mail}>{vendor.email}</Contact>
          <Contact icon={MapPin}>{vendor.address}</Contact>
          {!vendor.contactPerson && !vendor.phone && !vendor.email && !vendor.address && <p className="text-sm text-slate-500">No contact details recorded yet.</p>}
        </div>
      </section>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
        <StatCard label="Rolls purchased" value={formatNumber(summary.totalRolls)} tone="accent" />
        <StatCard label="Total length" value={formatMetres(summary.totalLength)} />
        <StatCard label="Products" value={formatNumber(summary.productsPurchased)} hint={summary.lastPurchaseAt ? `Last purchase ${formatDateTime(summary.lastPurchaseAt)}` : 'No purchases yet'} />
      </div>

      <section>
        <h3 className="mb-2 text-sm font-semibold text-slate-900">Products purchased from this vendor</h3>
        <DataTable columns={productColumns} rows={d.products} rowKey="productId" emptyTitle="No purchases yet" emptyDescription="Products appear here once stock is received from this vendor." />
      </section>

      <section>
        <h3 className="mb-2 text-sm font-semibold text-slate-900">Recent purchases</h3>
        <MovementsTable rows={d.recent} emptyTitle="No purchases yet" />
      </section>
    </div>
  )
}

export default function AdminVendors() {
  const [search, setSearch] = useState('')
  const [editor, setEditor] = useState(null) // { vendor? }
  const [viewing, setViewing] = useState(null) // vendor row
  const [detailsKey, setDetailsKey] = useState(0)
  const debounced = useDebounce(search.trim())
  const { data, loading, error, reload } = useApi(() => getVendors(debounced ? { search: debounced } : {}), [debounced])

  const columns = [
    { key: 'name', header: 'Vendor', render: (v) => <span className="font-medium text-slate-900">{v.name}</span> },
    { key: 'contactPerson', header: 'Contact person', hideOnMobile: true, render: (v) => v.contactPerson || '-' },
    { key: 'phone', header: 'Phone', render: (v) => <span className="whitespace-nowrap">{v.phone || '-'}</span> },
    { key: 'email', header: 'Email', hideOnMobile: true, render: (v) => v.email || '-' },
    {
      key: 'actions', header: 'Actions', align: 'right',
      render: (v) => (
        <div className="flex justify-end gap-1" onClick={(e) => e.stopPropagation()}>
          <Button size="sm" variant="ghost" onClick={() => setViewing(v)}>View</Button>
          <Button size="sm" variant="ghost" icon={Pencil} onClick={() => setEditor({ vendor: v })} aria-label={`Edit ${v.name}`}>Edit</Button>
        </div>
      ),
    },
  ]

  const onSaved = (vendor) => {
    setEditor(null)
    reload()
    if (viewing && viewing._id === vendor._id) { setViewing(vendor); setDetailsKey((k) => k + 1) }
  }

  return (
    <>
      <PageHeader
        title="Vendors"
        description="Supplier contacts and what has been purchased from each."
        actions={
          <>
            <Button variant="secondary" icon={RefreshCw} onClick={reload}>Refresh</Button>
            <Button variant="primary" icon={Plus} onClick={() => setEditor({})}>Add vendor</Button>
          </>
        }
      />

      <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <SearchBar value={search} onChange={setSearch} placeholder="Search by vendor or contact person" />
        {data && <p className="text-sm text-slate-500">{formatNumber(data.count)} vendors</p>}
      </div>

      {error ? (
        <ErrorState error={error} onRetry={reload} />
      ) : (
        <DataTable
          columns={columns} rows={data?.data} rowKey="_id" loading={loading && !data} onRowClick={setViewing}
          emptyTitle={debounced ? 'No vendors match your search' : 'No vendors yet'}
          emptyDescription={debounced ? 'Try a different name.' : 'Add a vendor so stock receipts can be linked to a supplier.'}
        />
      )}

      <Drawer open={!!viewing && !editor} onClose={() => setViewing(null)} title={viewing?.name} subtitle="Vendor details and purchase history">
        {viewing && <VendorDetails key={`${viewing._id}-${detailsKey}`} vendorId={viewing._id} onEdit={(v) => setEditor({ vendor: v })} />}
      </Drawer>

      <Drawer open={!!editor} onClose={() => setEditor(null)} title={editor?.vendor ? 'Edit vendor' : 'Add vendor'} subtitle={editor?.vendor?.name}>
        {editor && <VendorForm key={editor.vendor?._id || 'new'} vendor={editor.vendor} onSaved={onSaved} onCancel={() => setEditor(null)} />}
      </Drawer>
    </>
  )
}
