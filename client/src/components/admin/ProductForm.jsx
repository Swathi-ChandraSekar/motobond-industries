import { useState } from 'react'
import FormField, { inputClass, inputState } from '../common/FormField'
import Button from '../common/Button'
import { createProduct, updateProduct } from '../../api/products'
import { getErrorMessage } from '../../api/errors'
import { toNumber } from '../../utils/number'
import { notify } from '../../utils/notify'

const toForm = (p) => ({
  name: p?.name ?? '', sku: p?.sku ?? '', category: p?.category ?? '', brand: p?.brand ?? '',
  width: p?.width ?? '', thickness: p?.thickness ?? '', standardRollLength: p?.standardRollLength ?? '',
  purchasePrice: p?.purchasePrice ?? '', sellingPrice: p?.sellingPrice ?? '', minimumStock: p?.minimumStock ?? 0,
})

const SKU_RE = /^[A-Za-z0-9][A-Za-z0-9\-_./]*$/

// Mirrors the backend rules (utils/validators.js) so users get instant feedback; the server still has the final say.
function validate(f) {
  const e = {}
  const text = (k, label, max) => {
    const v = String(f[k]).trim()
    if (!v) e[k] = `${label} is required`
    else if (v.length > max) e[k] = `${label} must be at most ${max} characters`
  }
  text('name', 'Product name', 150)
  text('sku', 'SKU', 50)
  if (!e.sku && !SKU_RE.test(f.sku.trim())) e.sku = "Use letters, numbers, '-', '_', '.' or '/'"
  text('category', 'Category', 100)
  if (f.brand.length > 100) e.brand = 'Brand must be at most 100 characters'

  const positive = (k, label) => {
    const n = toNumber(f[k])
    if (Number.isNaN(n)) e[k] = `${label} is required`
    else if (!Number.isFinite(n) || n <= 0) e[k] = `${label} must be greater than 0`
  }
  positive('width', 'Width')
  positive('thickness', 'Thickness')
  positive('standardRollLength', 'Roll length')

  const price = (k, label) => {
    const n = toNumber(f[k])
    if (Number.isNaN(n)) e[k] = `${label} is required`
    else if (!Number.isFinite(n) || n < 0) e[k] = `${label} cannot be negative`
  }
  price('purchasePrice', 'Purchase price')
  price('sellingPrice', 'Selling price')

  const min = toNumber(f.minimumStock)
  if (Number.isNaN(min)) e.minimumStock = 'Enter 0 for no alert'
  else if (!Number.isInteger(min) || min < 0) e.minimumStock = 'Use a whole number, 0 or more'
  return e
}

export default function ProductForm({ product, categories = [], onSaved, onCancel }) {
  const editing = !!product
  const [form, setForm] = useState(() => toForm(product))
  const [errors, setErrors] = useState({})
  const [banner, setBanner] = useState('')
  const [saving, setSaving] = useState(false)

  const onInput = (key) => (e) => {
    setForm((f) => ({ ...f, [key]: e.target.value }))
    setErrors((x) => ({ ...x, [key]: undefined }))
  }

  const submit = async (e) => {
    e.preventDefault()
    if (saving) return
    setBanner('')
    const found = validate(form)
    setErrors(found)
    if (Object.keys(found).length) return

    const body = {
      name: form.name.trim(), sku: form.sku.trim(), category: form.category.trim(), brand: form.brand.trim(),
      width: toNumber(form.width), thickness: toNumber(form.thickness), standardRollLength: toNumber(form.standardRollLength),
      purchasePrice: toNumber(form.purchasePrice), sellingPrice: toNumber(form.sellingPrice), minimumStock: toNumber(form.minimumStock),
    }
    setSaving(true)
    try {
      const res = editing ? await updateProduct(product._id, body) : await createProduct(body)
      notify.success(editing ? `${res.data.name} updated` : `${res.data.name} added`)
      onSaved(res.data)
    } catch (err) {
      if (err.status === 409) setErrors((x) => ({ ...x, sku: err.message }))
      else setBanner(getErrorMessage(err))
    } finally {
      setSaving(false)
    }
  }

  const field = (key, label, props = {}) => (
    <FormField label={label} htmlFor={`pf-${key}`} error={errors[key]} hint={props.hint} required={props.required !== false}>
      <input id={`pf-${key}`} value={form[key]} onChange={onInput(key)} className={`${inputClass} ${inputState(errors[key])}`}
        aria-invalid={!!errors[key]} {...props.input} />
    </FormField>
  )
  const num = (step = 'any') => ({ type: 'number', inputMode: 'decimal', min: 0, step })

  const sell = toNumber(form.sellingPrice)
  const buy = toNumber(form.purchasePrice)
  const lowMargin = Number.isFinite(sell) && Number.isFinite(buy) && sell < buy

  return (
    <form onSubmit={submit} noValidate className="space-y-5">
      {banner && <div role="alert" className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">{banner}</div>}

      <div className="grid gap-4 sm:grid-cols-2">
        <div className="sm:col-span-2">{field('name', 'Product name', { input: { maxLength: 150, placeholder: 'e.g. 3M VHB Acrylic Foam Tape' } })}</div>
        {field('sku', 'SKU', { hint: 'Unique. Saved in capitals.', input: { maxLength: 50, placeholder: 'e.g. MB-VHB-12', className: `${inputClass} ${inputState(errors.sku)} uppercase` } })}
        <FormField label="Category / type" htmlFor="pf-category" error={errors.category} required>
          <input id="pf-category" list="pf-categories" value={form.category} onChange={onInput('category')} maxLength={100} placeholder="e.g. Double-sided foam"
            className={`${inputClass} ${inputState(errors.category)}`} aria-invalid={!!errors.category} />
          <datalist id="pf-categories">{categories.map((c) => <option key={c} value={c} />)}</datalist>
        </FormField>
        <div className="sm:col-span-2">{field('brand', 'Brand / manufacturer', { required: false, input: { maxLength: 100, placeholder: 'e.g. 3M' } })}</div>
        {field('width', 'Width (mm)', { input: num() })}
        {field('thickness', 'Thickness (mm)', { input: num() })}
        {field('standardRollLength', 'Standard roll length (m)', { input: num() })}
        {field('minimumStock', 'Minimum stock (rolls)', { hint: 'Low-stock alert below this many usable rolls. 0 = no alert.', input: num(1) })}
        {field('purchasePrice', 'Purchase price (INR per roll)', { input: num('0.01') })}
        {field('sellingPrice', 'Selling price (INR)', { input: num('0.01') })}
      </div>

      {lowMargin && <p className="text-xs text-accent-700">Selling price is below the purchase price. You can still save.</p>}

      <div className="flex justify-end gap-2 border-t border-slate-200 pt-4">
        <Button variant="secondary" onClick={onCancel} disabled={saving}>Cancel</Button>
        <Button type="submit" variant="primary" loading={saving}>{editing ? 'Save changes' : 'Add product'}</Button>
      </div>
    </form>
  )
}
