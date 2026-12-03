import toast from 'react-hot-toast'
import { getErrorMessage } from '../api/errors'

// Thin wrapper so every screen shows toasts the same way.
export const notify = {
  success: (msg) => toast.success(msg),
  error: (err) => toast.error(typeof err === 'string' ? err : getErrorMessage(err)),
  info: (msg) => toast(msg),
}
