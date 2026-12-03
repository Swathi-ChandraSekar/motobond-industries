import { CheckCircle2, XCircle } from 'lucide-react'
import useApi from '../../hooks/useApi'
import { getHealth } from '../../api/dashboard'
import { API_URL } from '../../config/env'

// Live backend connection check (GET /health). Shows real status only, no sample data.
export default function ApiStatus() {
  const { data, loading, error } = useApi(getHealth, [])
  return (
    <div className="flex items-start gap-3 rounded-xl border border-slate-200 bg-white p-4 text-sm">
      {loading ? (
        <span className="mt-0.5 h-5 w-5 animate-pulse rounded-full bg-slate-200" />
      ) : error ? (
        <XCircle className="mt-0.5 h-5 w-5 text-red-600" aria-hidden />
      ) : (
        <CheckCircle2 className="mt-0.5 h-5 w-5 text-emerald-600" aria-hidden />
      )}
      <div>
        <p className="font-medium text-slate-900">
          {loading ? 'Checking backend...' : error ? 'Backend not reachable' : 'Backend connected'}
        </p>
        <p className="text-slate-500">{error ? error.message : data?.message}</p>
        <p className="mt-1 break-all font-mono text-xs text-slate-400">{API_URL}</p>
      </div>
    </div>
  )
}
