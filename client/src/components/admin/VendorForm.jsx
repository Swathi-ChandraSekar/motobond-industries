import { useState } from 'react'
import FormField, { inputClass, inputState } from '../common/FormField'
import Button from '../common/Button'
import { createVendor, updateVendor } from '../../api/vendors'
import { getErrorMessage } from '../../api/errors'
import { notify } from '../../utils/notify'

const toForm = (v) => ({ name: v?.name ?? '', contactPerson: v?.contactPerson ?? '', phone: v?.phone ?? '', email: v?.email ?? '', address: v?.address ?? '' })

function validate(f) {
  const e = {}
  const name = f.name.trim()
  if (!name) e.name = 'Vendor name is required'
  else if (name.length > 150) e.name = 'Vendor name must be at most 150 characters'
  if (f.contactPerson.length > 100) e.contactPerson = 'Keep this under 100 characters'
  if (f.phone.trim() && !/^[0-9+\-()\s]{6,20}$/.test(f.phone.trim())) e.phone = 'Use 6-20 characters: digits, spaces, +, -, ( )'
  if (f.email.trim() && !/^\S+@\S+\.\S+$/.test(f.email.trim())) e.email = 'Enter a valid email address'
  if (f.address.length > 300) e.address = 'Keep the address under 300 characters'
  return e
}

export default function VendorForm({ vendor, onSaved, onCancel }) {
  const editing = !!vendor
  const [form, setForm] = useState(() => toForm(vendor))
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

    const body = Object.fromEntries(Object.entries(form).map(([k, v]) => [k, v.trim()]))
    setSaving(true)
    try {
      const res = editing ? await updateVendor(vendor._id, body) : await createVendor(body)
      notify.success(editing ? `${res.data.name} updated` : `${res.data.name} added`)
      onSaved(res.data)
    } catch (err) {
      setBanner(getErrorMessage(err))
    } finally {
      setSaving(false)
    }
  }

  const field = (key, label, { required = false, hint, input } = {}) => (
    <FormField label={label} htmlFor={`vf-${key}`} error={errors[key]} hint={hint} required={required}>
      <input id={`vf-${key}`} value={form[key]} onChange={onInput(key)} className={`${inputClass} ${inputState(errors[key])}`} aria-invalid={!!errors[key]} {...input} />
    </FormField>
  )

  return (
    <form onSubmit={submit} noValidate className="space-y-5">
      {banner && <div role="alert" className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">{banner}</div>}
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="sm:col-span-2">{field('name', 'Vendor name', { required: true, input: { maxLength: 150 } })}</div>
        {field('contactPerson', 'Contact person', { input: { maxLength: 100 } })}
        {field('phone', 'Phone', { input: { type: 'tel', maxLength: 20, placeholder: '+91 98765 43210' } })}
        <div className="sm:col-span-2">{field('email', 'Email', { input: { type: 'email', maxLength: 150 } })}</div>
        <div className="sm:col-span-2">
          <FormField label="Address" htmlFor="vf-address" error={errors.address}>
            <textarea id="vf-address" rows={3} maxLength={300} value={form.address} onChange={onInput('address')}
              className={`w-full rounded-lg border bg-white px-3 py-2 text-sm focus:outline-none focus:ring-2 ${inputState(errors.address)}`} />
          </FormField>
        </div>
      </div>
      <div className="flex justify-end gap-2 border-t border-slate-200 pt-4">
        <Button variant="secondary" onClick={onCancel} disabled={saving}>Cancel</Button>
        <Button type="submit" variant="primary" loading={saving}>{editing ? 'Save changes' : 'Add vendor'}</Button>
      </div>
    </form>
  )
}
