import { useRef, useState } from 'react'
import { Check } from 'lucide-react'
import { Button } from './ui.jsx'
import { focusRing } from '../utils/classes.js'
import { submitEnquiry } from '../services/enquiry.js'

const EMPTY = { name: '', company: '', email: '', phone: '', message: '' }

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/
const PHONE_RE = /^\+?[0-9\s\-()]{7,18}$/

function validate(v) {
  const e = {}
  if (v.name.trim().length < 2) e.name = 'Enter your full name.'
  if (!v.company.trim()) e.company = 'Enter your company name.'
  if (!v.email.trim()) e.email = 'Enter your email address.'
  else if (!EMAIL_RE.test(v.email.trim())) e.email = 'Enter a valid email address, e.g. name@company.com.'
  if (v.phone.trim() && !PHONE_RE.test(v.phone.trim())) e.phone = 'Enter a valid phone number (digits, spaces, + - ( ) only).'
  if (v.message.trim().length < 10) e.message = 'Describe your enquiry in at least 10 characters.'
  return e
}

const fields = [
  { name: 'name', label: 'Name', type: 'text', autoComplete: 'name', required: true },
  { name: 'company', label: 'Company', type: 'text', autoComplete: 'organization', required: true },
  { name: 'email', label: 'Email', type: 'email', autoComplete: 'email', required: true },
  { name: 'phone', label: 'Phone', type: 'tel', autoComplete: 'tel', required: false },
]

const inputBase =
  'mt-2 block w-full min-h-12 bg-mb-graphite px-4 py-3 text-base text-mb-white placeholder:text-mb-mist/40 border transition-colors duration-200 focus:outline-none focus:border-mb-white'

export default function EnquiryForm() {
  const [values, setValues] = useState(EMPTY)
  const [errors, setErrors] = useState({})
  const [status, setStatus] = useState('idle') // idle | submitting | done
  const formRef = useRef(null)

  const onChange = (e) => {
    const { name, value } = e.target
    setValues((v) => ({ ...v, [name]: value }))
    if (errors[name]) setErrors((er) => ({ ...er, [name]: undefined }))
  }

  const onBlur = (e) => {
    const { name } = e.target
    const msg = validate(values)[name]
    setErrors((er) => ({ ...er, [name]: msg }))
  }

  const onSubmit = async (e) => {
    e.preventDefault()
    const found = validate(values)
    setErrors(found)
    const first = Object.keys(found)[0]
    if (first) {
      formRef.current?.elements[first]?.focus()
      return
    }
    setStatus('submitting')
    await submitEnquiry(values)
    setStatus('done')
  }

  const reset = () => {
    setValues(EMPTY)
    setErrors({})
    setStatus('idle')
  }

  if (status === 'done') {
    return (
      <div role="status" className="self-start border border-mb-steel/50 bg-mb-graphite p-8 sm:p-10">
        <span className="grid size-10 place-items-center bg-mb-burgundy text-mb-white">
          <Check aria-hidden="true" className="size-5" />
        </span>
        <h3 className="mt-6 text-2xl font-bold tracking-tight text-mb-white">Enquiry details validated</h3>
        <p className="mt-3 max-w-md leading-relaxed text-mb-mist/80">
          Thank you, {values.name.trim()}. Your details are complete, but this website is not yet connected to a server, so
          <strong className="font-semibold text-mb-white"> your enquiry has not been sent</strong>. Online enquiries will be enabled in a later release.
        </p>
        <Button type="button" variant="secondary" onClick={reset} className="mt-8">
          Start a new enquiry
        </Button>
      </div>
    )
  }

  const busy = status === 'submitting'

  return (
    <form ref={formRef} onSubmit={onSubmit} noValidate aria-label="Enquiry form" className="bg-mb-graphite p-6 sm:p-10">
      <p className="mb-6 text-sm text-mb-mist/70">Fields marked <span aria-hidden="true">*</span><span className="sr-only">with an asterisk</span> are required.</p>
      <div className="grid gap-6 sm:grid-cols-2">
        {fields.map((f) => (
          <div key={f.name}>
            <label htmlFor={`enq-${f.name}`} className="text-sm font-medium text-mb-white">
              {f.label}{f.required && <span aria-hidden="true"> *</span>}
            </label>
            <input
              id={`enq-${f.name}`}
              name={f.name}
              type={f.type}
              autoComplete={f.autoComplete}
              required={f.required}
              value={values[f.name]}
              onChange={onChange}
              onBlur={onBlur}
              disabled={busy}
              aria-invalid={errors[f.name] ? 'true' : undefined}
              aria-describedby={errors[f.name] ? `enq-${f.name}-error` : undefined}
              className={`${inputBase} ${errors[f.name] ? 'border-mb-white' : 'border-mb-steel/50'}`}
            />
            {errors[f.name] && <p id={`enq-${f.name}-error`} role="alert" className="mt-2 border-l-2 border-mb-burgundy bg-mb-black/40 py-1 pl-3 text-sm text-mb-white">{errors[f.name]}</p>}
          </div>
        ))}
        <div className="sm:col-span-2">
          <label htmlFor="enq-message" className="text-sm font-medium text-mb-white">Enquiry message <span aria-hidden="true">*</span></label>
          <textarea
            id="enq-message"
            name="message"
            rows={5}
            required
            value={values.message}
            onChange={onChange}
            onBlur={onBlur}
            disabled={busy}
            placeholder="Tape type, quantity, roll or cut-length requirement…"
            aria-invalid={errors.message ? 'true' : undefined}
            aria-describedby={errors.message ? 'enq-message-error' : undefined}
            className={`${inputBase} resize-y ${errors.message ? 'border-mb-white' : 'border-mb-steel/50'}`}
          />
          {errors.message && <p id="enq-message-error" role="alert" className="mt-2 border-l-2 border-mb-burgundy bg-mb-black/40 py-1 pl-3 text-sm text-mb-white">{errors.message}</p>}
        </div>
      </div>
      <button
        type="submit"
        disabled={busy}
        className={`mt-8 inline-flex min-h-12 w-full items-center justify-center bg-mb-burgundy px-8 text-sm font-semibold tracking-wide text-mb-white transition hover:brightness-125 disabled:opacity-60 sm:w-auto ${focusRing}`}
      >
        {busy ? 'Checking…' : 'Submit enquiry'}
      </button>
    </form>
  )
}
