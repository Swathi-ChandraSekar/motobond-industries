import { Loader2 } from 'lucide-react'

export default function Loader({ label = 'Loading...', fullPage = false }) {
  return (
    <div role="status" className={`flex items-center justify-center gap-2 text-sm text-slate-500 ${fullPage ? 'min-h-[60vh]' : 'py-12'}`}>
      <Loader2 className="h-5 w-5 animate-spin text-primary-600" aria-hidden />
      <span>{label}</span>
    </div>
  )
}
