import { useCallback, useEffect, useRef, useState } from 'react'

// Runs an API function on mount (and when deps change) and tracks loading / error state.
// Usage: const { data, loading, error, reload } = useApi(() => inventoryApi.getInventory({ search }), [search])
export default function useApi(fn, deps = []) {
  const [state, setState] = useState({ data: null, loading: true, error: null })
  const fnRef = useRef(fn)
  const seq = useRef(0) // id of the latest request: older responses are ignored
  const alive = useRef(true)
  useEffect(() => {
    fnRef.current = fn
  })
  useEffect(() => {
    alive.current = true
    return () => { alive.current = false }
  }, [])

  const run = useCallback(async () => {
    const id = ++seq.current
    setState((s) => ({ ...s, loading: true, error: null }))
    try {
      const data = await fnRef.current()
      if (id !== seq.current || !alive.current) return // a newer request started, or the page was left
      setState({ data, loading: false, error: null })
    } catch (error) {
      if (id !== seq.current || !alive.current) return
      setState({ data: null, loading: false, error })
    }
  }, [])

  useEffect(() => {
    run()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps)

  return { ...state, reload: run }
}
