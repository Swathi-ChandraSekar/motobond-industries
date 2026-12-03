import { Toaster } from 'react-hot-toast'

// Mounted once in App. Use `notify` from utils/notify.js to trigger toasts.
export default function AppToaster() {
  return (
    <Toaster
      position="top-right"
      toastOptions={{
        duration: 4000,
        style: { fontSize: '14px', borderRadius: '10px', color: '#1e293b' },
        success: { iconTheme: { primary: '#059669', secondary: '#fff' } },
        error: { duration: 6000 },
      }}
    />
  )
}
