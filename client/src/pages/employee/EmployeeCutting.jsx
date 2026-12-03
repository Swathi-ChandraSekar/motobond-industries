import { useRef, useState } from 'react'
import { CheckCircle2, Scissors, Search } from 'lucide-react'
import PageHeader from '../../components/common/PageHeader'
import FormField, { inputClass, inputState } from '../../components/common/FormField'
import SearchableSelect from '../../components/common/SearchableSelect'
import Button from '../../components/common/Button'
import DataTable from '../../components/common/DataTable'
import ErrorState from '../../components/common/ErrorState'
import Loader from '../../components/common/Loader'
import StatusBadge from '../../components/common/StatusBadge'
import useApi from '../../hooks/useApi'
import { getProducts } from '../../api/products'
import { getProductInventory } from '../../api/inventory'
import { lookupRoll } from '../../api/rolls'
import { createCut } from '../../api/cutting'
import { formatMetres } from '../../utils/format'
import { round2, toNumber } from '../../utils/number'
import { notify } from '../../utils/notify'

// Returns an error message, or '' when the cut is valid.
function checkCut(raw, remaining) {
  const cut = toNumber(raw)
  if (Number.isNaN(cut)) return 'Enter the cutting length'
  if (!Number.isFinite(cut) || cut <= 0) return 'Cutting length must be greater than 0'
  if (round2(cut) !== cut) return 'Use at most 2 decimal places'
  if (cut > remaining) return `Only ${formatMetres(remaining)} left on this roll`
  return ''
}

// Both sources of a roll are mapped to one shape. `rollId` is the human roll ID the API expects;
// `id` is the database id and is never sent as a roll ID.
const fromList = (r, product) => ({
  id: r.id, rollId: r.rollId, originalLength: r.originalLength, remainingLength: r.remainingLength,
  status: r.status, vendorName: r.vendorName, productId: product.productId, productName: product.name, sku: product.sku,
})
const fromApi = (r) => ({
  id: r.id, rollId: r.rollId, originalLength: r.originalLength, remainingLength: r.remainingLength,
  status: r.status, vendorName: r.vendor?.name ?? null,
  productId: r.product.productId, productName: r.product.name, sku: r.product.sku,
})

const rollColumns = [
  { key: 'rollId', header: 'Roll ID', render: (r) => <span className="font-mono text-xs">{r.rollId}</span> },
  { key: 'originalLength', header: 'Original', align: 'right', render: (r) => formatMetres(r.originalLength) },
  { key: 'remainingLength', header: 'Remaining', align: 'right', render: (r) => <strong>{formatMetres(r.remainingLength)}</strong> },
  { key: 'vendorName', header: 'Vendor', hideOnMobile: true, render: (r) => r.vendorName || '-' },
]

export default function EmployeeCutting() {
  const [productId, setProductId] = useState('')
  const [rollQuery, setRollQuery] = useState('')
  const [selected, setSelected] = useState(null)
  const [finding, setFinding] = useState(false)
  const [findError, setFindError] = useState('')
  const [cutLength, setCutLength] = useState('')
  const [notes, setNotes] = useState('')
  const [touched, setTouched] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [lastCut, setLastCut] = useState(null)
  const inFlight = useRef(false)

  const products = useApi(() => getProducts({ isActive: 'true' }), [])
  const rollsRes = useApi(() => (productId ? getProductInventory(productId, { status: 'available' }) : Promise.resolve(null)), [productId])

  const productOptions = (products.data?.data || []).map((p) => ({ value: p._id, label: p.name, sublabel: p.sku }))
  // A roll found by ID may belong to a deactivated product, which is not in the active list.
  if (selected && productId && !productOptions.some((o) => o.value === productId)) {
    productOptions.push({ value: productId, label: selected.productName, sublabel: selected.sku })
  }
  const detail = rollsRes.data?.data
  const usable = (detail?.rolls || []).filter((r) => r.isUsable)
  // Typing narrows the list; once a roll has been found by its exact ID, show the whole list again.
  const typed = rollQuery.trim().toLowerCase()
  const q = selected && selected.rollId.toLowerCase() === typed ? '' : typed
  const visible = q ? usable.filter((r) => r.rollId.toLowerCase().includes(q)) : usable

  const resetForm = () => { setCutLength(''); setNotes(''); setTouched(false); setLastCut(null) }

  const pickProduct = (id) => {
    setProductId(id)
    setSelected(null)
    setRollQuery('')
    setFindError('')
    resetForm()
  }

  const pickRoll = (r) => { setSelected(fromList(r, detail.product)); resetForm() }

  // Exact lookup by roll ID: GET /rolls?rollId=...
  const onFind = async (e) => {
    e.preventDefault()
    const code = rollQuery.trim()
    if (!code || finding) return
    setFinding(true)
    setFindError('')
    try {
      const found = await lookupRoll(code)
      setProductId(found.product.productId)
      setSelected(fromApi(found))
      resetForm()
    } catch (err) {
      setSelected(null)
      setFindError(err.message)
    } finally {
      setFinding(false)
    }
  }

  const cuttable = !!selected && selected.status === 'available' && selected.remainingLength > 0
  const cutError = cuttable ? checkCut(cutLength, selected.remainingLength) : ''
  const cutNum = toNumber(cutLength)
  const preview = cuttable && !cutError ? round2(selected.remainingLength - cutNum) : null

  const submit = async (e) => {
    e.preventDefault()
    setTouched(true)
    if (inFlight.current || !cuttable || cutError) return
    inFlight.current = true
    setSubmitting(true)
    try {
      const res = await createCut({ productId: selected.productId, rollId: selected.rollId, cutLength: cutNum, notes: notes.trim() })
      const updated = fromApi(res.data.roll) // the backend's view of the roll after the cut
      notify.success(`Cut ${formatMetres(cutNum)} from ${updated.rollId}`)
      setLastCut({ rollId: updated.rollId, cut: cutNum, remaining: updated.remainingLength, status: updated.status })
      setSelected(updated)
      setCutLength('')
      setNotes('')
      setTouched(false)
      rollsRes.reload() // refresh the available rolls and lengths
    } catch (err) {
      notify.error(err)
    } finally {
      inFlight.current = false
      setSubmitting(false)
    }
  }

  return (
    <>
      <PageHeader title="Tape Cutting" description="Cut a length from a roll. The remaining length stays on the same roll." />

      {products.error ? (
        <ErrorState error={products.error} onRetry={products.reload} />
      ) : (
        <div className="grid gap-6 lg:grid-cols-5">
          <section className="space-y-4 lg:col-span-3">
            <div className="grid gap-4 rounded-xl border border-slate-200 bg-white p-5 sm:grid-cols-2">
              <FormField label="Product" htmlFor="cutProduct">
                <SearchableSelect id="cutProduct" options={productOptions} value={productId} onChange={pickProduct} loading={products.loading} placeholder="Search name or SKU" />
              </FormField>
              <form onSubmit={onFind}>
                <FormField label="Roll ID" htmlFor="rollQuery" error={findError} hint="Type a roll ID and press Find">
                  <div className="flex gap-2">
                    <input id="rollQuery" type="search" value={rollQuery} onChange={(e) => { setRollQuery(e.target.value); setFindError('') }} placeholder="e.g. MB-PE-10-A1B2C3-001" className={`${inputClass} ${inputState(findError)}`} />
                    <Button type="submit" variant="secondary" icon={Search} loading={finding} disabled={!rollQuery.trim()}>Find</Button>
                  </div>
                </FormField>
              </form>
            </div>

            {!productId && <p className="rounded-xl border border-dashed border-slate-300 bg-white p-6 text-center text-sm text-slate-500">Choose a product, or find a roll by its ID.</p>}
            {productId && rollsRes.loading && !detail && <Loader label="Loading rolls..." />}
            {rollsRes.error && <ErrorState error={rollsRes.error} onRetry={rollsRes.reload} />}
            {detail && (
              <DataTable
                columns={rollColumns}
                rows={visible}
                rowKey="id"
                onRowClick={pickRoll}
                emptyTitle={q ? 'No listed roll matches that text' : 'No usable rolls for this product'}
                emptyDescription={q ? 'Press Find to look the exact roll ID up.' : 'Receive stock first, or the remaining rolls are damaged or used up.'}
              />
            )}
          </section>

          <aside className="lg:col-span-2">
            <form onSubmit={submit} noValidate className="space-y-4 rounded-xl border border-slate-200 bg-white p-5 lg:sticky lg:top-20">
              <h2 className="flex items-center gap-2 text-base font-semibold text-slate-900"><Scissors className="h-4 w-4 text-accent-600" /> Cut details</h2>

              {!selected ? (
                <p className="text-sm text-slate-500">Select a roll from the list, or find one by its ID.</p>
              ) : (
                <>
                  <dl className="grid grid-cols-2 gap-x-4 gap-y-3 rounded-lg bg-slate-50 p-4 text-sm">
                    <div className="col-span-2"><dt className="text-xs text-slate-500">Product</dt><dd className="font-medium text-slate-900">{selected.productName} <span className="font-mono text-xs text-slate-500">({selected.sku})</span></dd></div>
                    <div><dt className="text-xs text-slate-500">Roll ID</dt><dd className="break-all font-mono text-xs">{selected.rollId}</dd></div>
                    <div><dt className="text-xs text-slate-500">Status</dt><dd><StatusBadge status={selected.status} /></dd></div>
                    <div><dt className="text-xs text-slate-500">Original length</dt><dd className="font-medium">{formatMetres(selected.originalLength)}</dd></div>
                    <div><dt className="text-xs text-slate-500">Remaining length</dt><dd className="font-medium">{formatMetres(selected.remainingLength)}</dd></div>
                    {selected.vendorName && <div className="col-span-2"><dt className="text-xs text-slate-500">Vendor</dt><dd>{selected.vendorName}</dd></div>}
                  </dl>

                  {!cuttable ? (
                    <p className="rounded-lg bg-accent-50 p-3 text-sm text-accent-700">
                      {selected.status === 'available' ? 'This roll has no tape left.' : `This roll is ${selected.status} and cannot be cut.`}
                    </p>
                  ) : (
                    <>
                      <FormField label="Cutting length (metres)" htmlFor="cutLength" required error={touched || cutLength ? cutError : ''}>
                        <input id="cutLength" type="number" inputMode="decimal" min="0" step="any" value={cutLength} onChange={(e) => setCutLength(e.target.value)} className={`${inputClass} ${inputState((touched || cutLength) && cutError)}`} />
                      </FormField>

                      <div className={`rounded-lg border p-3 text-sm ${preview != null ? 'border-primary-100 bg-primary-50' : 'border-slate-200 bg-slate-50'}`}>
                        <p className="text-xs text-slate-500">Remaining after cut</p>
                        <p className="text-xl font-semibold tabular-nums text-slate-900">{preview != null ? formatMetres(preview) : '-'}</p>
                        {preview === 0 && <p className="mt-1 text-xs text-accent-700">This uses the whole roll.</p>}
                      </div>

                      <FormField label="Notes" htmlFor="cutNotes" hint="Optional (e.g. job or part)">
                        <input id="cutNotes" type="text" maxLength={200} value={notes} onChange={(e) => setNotes(e.target.value)} className={`${inputClass} ${inputState()}`} />
                      </FormField>

                      <Button type="submit" variant="accent" className="w-full" loading={submitting} disabled={!!cutError}>Record cut</Button>
                    </>
                  )}
                </>
              )}

              {lastCut && (
                <p className="flex items-start gap-2 rounded-lg bg-emerald-50 p-3 text-sm text-emerald-800">
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
                  <span>
                    Cut {formatMetres(lastCut.cut)} from <span className="font-mono text-xs">{lastCut.rollId}</span>. {formatMetres(lastCut.remaining)} remaining{lastCut.status === 'exhausted' ? ' (roll used up)' : ''}.
                  </span>
                </p>
              )}
            </form>
          </aside>
        </div>
      )}
    </>
  )
}
