import { ChevronLeft, ChevronRight } from 'lucide-react'
import Button from './Button'
import { formatNumber } from '../../utils/format'

export default function Pagination({ page, totalPages, total, onChange }) {
  if (!total) return null
  return (
    <div className="mt-4 flex flex-col items-center justify-between gap-3 text-sm text-slate-500 sm:flex-row">
      <p>{formatNumber(total)} records · Page {page} of {Math.max(totalPages, 1)}</p>
      <div className="flex gap-2">
        <Button variant="secondary" size="sm" icon={ChevronLeft} disabled={page <= 1} onClick={() => onChange(page - 1)}>Previous</Button>
        <Button variant="secondary" size="sm" disabled={page >= totalPages} onClick={() => onChange(page + 1)}>
          Next <ChevronRight className="h-4 w-4" aria-hidden />
        </Button>
      </div>
    </div>
  )
}
