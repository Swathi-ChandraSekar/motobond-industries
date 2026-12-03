import { useState } from 'react'
import { ChevronDown } from 'lucide-react'
import { inputClass, inputState } from './FormField'

/**
 * Searchable single select. options: [{ value, label, sublabel? }]
 * Shows the selected label when closed and a search box while open.
 */
export default function SearchableSelect({ id, options, value, onChange, placeholder = 'Select...', disabled, loading, error }) {
  const [open, setOpen] = useState(false)
  const [query, setQuery] = useState('')

  const selected = options.find((o) => o.value === value)
  const q = query.trim().toLowerCase()
  const filtered = (q ? options.filter((o) => `${o.label} ${o.sublabel || ''}`.toLowerCase().includes(q)) : options).slice(0, 50)

  const choose = (o) => {
    onChange(o.value)
    setOpen(false)
    setQuery('')
  }

  return (
    <div className="relative">
      <input
        id={id}
        type="text"
        role="combobox"
        aria-expanded={open}
        autoComplete="off"
        disabled={disabled || loading}
        value={open ? query : selected ? selected.label : ''}
        placeholder={loading ? 'Loading...' : placeholder}
        onFocus={() => setOpen(true)}
        onChange={(e) => { setQuery(e.target.value); setOpen(true) }}
        onBlur={() => { setOpen(false); setQuery('') }}
        onKeyDown={(e) => e.key === 'Escape' && e.currentTarget.blur()}
        className={`${inputClass} ${inputState(error)} pr-9`}
      />
      <ChevronDown className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" aria-hidden />
      {open && (
        <ul className="absolute z-20 mt-1 max-h-64 w-full overflow-auto rounded-lg border border-slate-200 bg-white py-1 shadow-lg">
          {filtered.length === 0 && <li className="px-3 py-2 text-sm text-slate-500">No matches</li>}
          {filtered.map((o) => (
            <li key={o.value}>
              {/* onMouseDown fires before the input's blur closes the list */}
              <button type="button" onMouseDown={(e) => { e.preventDefault(); choose(o) }}
                className={`flex w-full flex-col px-3 py-2 text-left text-sm hover:bg-primary-50 ${o.value === value ? 'bg-primary-50' : ''}`}>
                <span className="font-medium text-slate-800">{o.label}</span>
                {o.sublabel && <span className="text-xs text-slate-500">{o.sublabel}</span>}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
