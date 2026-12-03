const tones = {
  success: 'bg-emerald-50 text-emerald-700 ring-emerald-600/20',
  warning: 'bg-accent-50 text-accent-700 ring-accent-600/20',
  danger: 'bg-red-50 text-red-700 ring-red-600/20',
  info: 'bg-primary-50 text-primary-700 ring-primary-600/20',
  neutral: 'bg-slate-100 text-slate-600 ring-slate-500/20',
}

// Maps domain statuses (roll status, transaction type, active flag, low stock) to a tone + label.
const presets = {
  available: ['success', 'Available'],
  damaged: ['danger', 'Damaged'],
  exhausted: ['neutral', 'Exhausted'],
  active: ['success', 'Active'],
  inactive: ['neutral', 'Inactive'],
  low: ['warning', 'Low stock'],
  out: ['danger', 'Out of stock'],
  ok: ['success', 'In stock'],
  STOCK_IN: ['success', 'Stock in'],
  CUT: ['warning', 'Cut'],
  ADJUSTMENT: ['info', 'Adjustment'],
}

export default function StatusBadge({ status, tone, children }) {
  const [presetTone, presetLabel] = presets[status] || ['neutral', status]
  return (
    <span className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium ring-1 ring-inset ${tones[tone || presetTone]}`}>
      {children || presetLabel}
    </span>
  )
}
