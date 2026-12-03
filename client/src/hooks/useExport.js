import { useRef, useState } from 'react'
import { notify } from '../utils/notify'

/**
 * Runs an async export once at a time. `exporting` drives the button's loading state;
 * the ref also blocks a second click that lands before React re-renders.
 * task() must resolve with { count, fileName }.
 */
export default function useExport() {
  const running = useRef(false)
  const [exporting, setExporting] = useState(false)

  const run = async (task) => {
    if (running.current) return
    running.current = true
    setExporting(true)
    try {
      const { count, fileName, label } = await task()
      notify.success(
        count === 0
          ? `No ${label} found. ${fileName} was downloaded with headers only.`
          : `${fileName} downloaded (${count} ${count === 1 ? label.replace(/s$/, '') : label}).`,
      )
    } catch (err) {
      notify.error(err)
    } finally {
      running.current = false
      setExporting(false)
    }
  }

  return { exporting, run }
}
