import { AlertTriangle } from 'lucide-react'
import Button from './Button'

// Shows an API error with a retry button. Pass the error caught from useApi / services.
export default function ErrorState({ error, onRetry }) {
  return (
    <div role="alert" className="flex flex-col items-center rounded-xl border border-red-200 bg-red-50 px-6 py-10 text-center">
      <AlertTriangle className="mb-2 h-6 w-6 text-red-600" aria-hidden />
      <p className="text-sm font-medium text-red-800">{error?.message || 'Something went wrong.'}</p>
      {error?.details?.length > 0 && (
        <ul className="mt-2 list-disc text-left text-xs text-red-700">
          {error.details.map((d) => <li key={d}>{d}</li>)}
        </ul>
      )}
      {onRetry && <Button variant="secondary" size="sm" className="mt-4" onClick={onRetry}>Try again</Button>}
    </div>
  )
}
