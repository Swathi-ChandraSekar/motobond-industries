// Compact KPI tile for dashboards (used by the Admin dashboard). Numbers prominent, labels small.
export default function KpiTile({ label, value, icon: Icon, tone = 'primary', hint, className = '' }) {
  const tones = { primary: 'bg-primary-50 text-primary-600', accent: 'bg-accent-50 text-accent-600' }
  return (
    <div className={`flex min-h-32 flex-col justify-between rounded-xl border border-slate-200 bg-white p-4 ${className}`}>
      <div className="flex items-start justify-between gap-2">
        <p className="text-xs font-medium text-slate-500">{label}</p>
        {Icon && (
          <span className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg ${tones[tone]}`}>
            <Icon className="h-4 w-4" aria-hidden />
          </span>
        )}
      </div>
      <div className="min-w-0">
        <p className="truncate text-2xl font-semibold tabular-nums text-slate-900 sm:text-3xl" title={String(value)}>{value}</p>
        {hint && <p className="mt-1 line-clamp-2 text-[11px] leading-snug text-slate-500">{hint}</p>}
      </div>
    </div>
  )
}
