import { useRef, useState } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { CheckCircle2 } from 'lucide-react'
import PageHeader from '../../components/common/PageHeader'
import FormField, { inputClass, inputState } from '../../components/common/FormField'
import SearchableSelect from '../../components/common/SearchableSelect'
import Button from '../../components/common/Button'
import ErrorState from '../../components/common/ErrorState'
import StatCard from '../../components/common/StatCard'
import useApi from '../../hooks/useApi'
import { getProducts } from '../../api/products'
import { getVendors } from '../../api/vendors'
import { getProductInventory } from '../../api/inventory'
import { createStockIn } from '../../api/stockIn'
import { formatMetres, formatNumber } from '../../utils/format'
import { toNumber } from '../../utils/number'
import { notify } from '../../utils/notify'

const EMPTY = { productId: '', vendorId: '', numberOfRolls: '', lengthPerRoll: '', invoiceNumber: '', notes: '' }
const MAX_ROLLS = 500

function validate(f) {
  const e = {}
  if (!f.productId) e.productId = 'Select a product'
  if (!f.vendorId) e.vendorId = 'Select a vendor'
  const rolls = toNumber(f.numberOfRolls)
  if (Number.isNaN(rolls)) e.numberOfRolls = 'Enter the number of rolls'
  else if (!Number.isInteger(rolls) || rolls < 1 || rolls > MAX_ROLLS) e.numberOfRolls = `Enter a whole number from 1 to ${MAX_ROLLS}`
  const len = toNumber(f.lengthPerRoll)
  if (Number.isNaN(len)) e.lengthPerRoll = 'Enter the length per roll'
  else if (!Number.isFinite(len) || len <= 0) e.lengthPerRoll = 'Length must be greater than 0'
  if (f.invoiceNumber.length > 60) e.invoiceNumber = 'Keep this under 60 characters'
  if (f.notes.length > 300) e.notes = 'Keep notes under 300 characters'
  return e
}

export default function EmployeeStockIn() {
  const base = useLocation().pathname.startsWith('/admin') ? '/admin' : '/employee'
  const [form, setForm] = useState(EMPTY)
  const [errors, setErrors] = useState({})
  const [submitting, setSubmitting] = useState(false)
  const [result, setResult] = useState(null)
  const inFlight = useRef(false) // blocks double clicks / double Enter before state updates

  const products = useApi(() => getProducts({ isActive: 'true' }), [])
  const vendors = useApi(() => getVendors(), [])
  // Current stock for the chosen product; reloaded after each successful receipt.
  const stock = useApi(() => (form.productId ? getProductInventory(form.productId, { status: 'available' }) : Promise.resolve(null)), [form.productId])

  const productOptions = (products.data?.data || []).map((p) => ({ value: p._id, label: p.name, sublabel: p.sku }))
  const vendorOptions = (vendors.data?.data || []).map((v) => ({ value: v._id, label: v.name, sublabel: v.contactPerson }))

  const set = (key) => (value) => {
    setForm((f) => ({ ...f, [key]: value }))
    setErrors((e) => ({ ...e, [key]: undefined }))
  }
  const onInput = (key) => (e) => set(key)(e.target.value)

  const rolls = toNumber(form.numberOfRolls)
  const len = toNumber(form.lengthPerRoll)
  const total = Number.isInteger(rolls) && rolls > 0 && len > 0 ? rolls * len : null

  const submit = async (e) => {
    e.preventDefault()
    if (inFlight.current) return
    const found = validate(form)
    setErrors(found)
    if (Object.keys(found).length) return

    inFlight.current = true
    setSubmitting(true)
    try {
      const res = await createStockIn({
        productId: form.productId,
        vendorId: form.vendorId,
        numberOfRolls: rolls,
        lengthPerRoll: len,
        ...(form.invoiceNumber.trim() ? { invoiceNumber: form.invoiceNumber.trim() } : {}),
        ...(form.notes.trim() ? { notes: form.notes.trim() } : {}),
      })
      notify.success(`${res.rollsAdded} roll(s) added (${formatMetres(res.totalLengthAdded)})`)
      setResult(res)
      setForm((f) => ({ ...EMPTY, productId: f.productId, vendorId: f.vendorId })) // keep selections for repeat entries
      stock.reload()
    } catch (err) {
      notify.error(err)
    } finally {
      inFlight.current = false
      setSubmitting(false)
    }
  }

  const loadError = products.error || vendors.error
  const noVendors = vendors.data && vendorOptions.length === 0
  const noProducts = products.data && productOptions.length === 0

  return (
    <>
      <PageHeader title="Add Stock" description="Record rolls received from a vendor. Each roll gets its own unique ID." />

      {loadError ? (
        <ErrorState error={loadError} onRetry={() => { products.reload(); vendors.reload() }} />
      ) : (
        <div className="grid gap-6 lg:grid-cols-3">
          <form onSubmit={submit} noValidate className="space-y-5 rounded-xl border border-slate-200 bg-white p-5 sm:p-6 lg:col-span-2">
            {(noVendors || noProducts) && (
              <p className="rounded-lg bg-accent-50 p-3 text-sm text-accent-700">
                {noProducts ? 'No active products exist yet. ' : ''}{noVendors ? 'No vendors exist yet. ' : ''}
                An admin needs to add them before stock can be received.
              </p>
            )}
            <div className="grid gap-5 sm:grid-cols-2">
              <FormField label="Product" htmlFor="productId" required error={errors.productId}>
                <SearchableSelect id="productId" options={productOptions} value={form.productId} onChange={set('productId')} loading={products.loading} placeholder="Search name or SKU" error={errors.productId} />
              </FormField>
              <FormField label="Vendor" htmlFor="vendorId" required error={errors.vendorId}>
                <SearchableSelect id="vendorId" options={vendorOptions} value={form.vendorId} onChange={set('vendorId')} loading={vendors.loading} placeholder="Select vendor" error={errors.vendorId} />
              </FormField>
              <FormField label="Number of rolls" htmlFor="numberOfRolls" required error={errors.numberOfRolls}>
                <input id="numberOfRolls" type="number" inputMode="numeric" min="1" max={MAX_ROLLS} step="1" value={form.numberOfRolls} onChange={onInput('numberOfRolls')} className={`${inputClass} ${inputState(errors.numberOfRolls)}`} />
              </FormField>
              <FormField label="Length per roll (metres)" htmlFor="lengthPerRoll" required error={errors.lengthPerRoll}>
                <input id="lengthPerRoll" type="number" inputMode="decimal" min="0" step="any" value={form.lengthPerRoll} onChange={onInput('lengthPerRoll')} className={`${inputClass} ${inputState(errors.lengthPerRoll)}`} />
              </FormField>
              <FormField label="Invoice number" htmlFor="invoiceNumber" error={errors.invoiceNumber} hint="Optional">
                <input id="invoiceNumber" type="text" value={form.invoiceNumber} onChange={onInput('invoiceNumber')} className={`${inputClass} ${inputState(errors.invoiceNumber)}`} />
              </FormField>
            </div>
            <FormField label="Notes" htmlFor="notes" error={errors.notes} hint="Optional">
              <textarea id="notes" rows={3} value={form.notes} onChange={onInput('notes')} className={`w-full rounded-lg border bg-white px-3 py-2 text-sm focus:outline-none focus:ring-2 ${inputState(errors.notes)}`} />
            </FormField>

            <div className="flex flex-col gap-3 border-t border-slate-100 pt-5 sm:flex-row sm:items-center sm:justify-between">
              <p className="text-sm text-slate-500">
                {total ? <>Total length received: <strong className="text-slate-900">{formatMetres(total)}</strong></> : 'Enter rolls and length to see the total.'}
              </p>
              <Button type="submit" loading={submitting} disabled={noVendors || noProducts}>Add stock</Button>
            </div>
          </form>

          <div className="space-y-4">
            {form.productId && (
              <div className="grid grid-cols-2 gap-3 lg:grid-cols-1">
                <StatCard label="Rolls in stock" value={stock.data ? formatNumber(stock.data.data.summary.availableRolls) : '...'} tone="accent" hint="Selected product" />
                <StatCard label="Remaining length" value={stock.data ? formatMetres(stock.data.data.summary.totalRemainingLength) : '...'} />
              </div>
            )}
            {result && (
              <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm">
                <p className="flex items-center gap-2 font-semibold text-emerald-800"><CheckCircle2 className="h-4 w-4" /> Last receipt recorded</p>
                <p className="mt-1 text-emerald-800">{result.rollsAdded} × {formatMetres(result.lengthPerRoll)} for {result.sku}</p>
                <p className="mt-2 text-xs font-medium text-emerald-900">Roll IDs</p>
                <ul className="mt-1 max-h-40 space-y-0.5 overflow-auto font-mono text-xs text-emerald-900">
                  {result.rollIds.map((id) => <li key={id}>{id}</li>)}
                </ul>
                <Link to={`${base}/inventory`} className="mt-3 inline-block font-medium text-primary-700 hover:underline">View inventory</Link>
              </div>
            )}
          </div>
        </div>
      )}
    </>
  )
}
