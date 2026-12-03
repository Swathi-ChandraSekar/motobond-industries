// Turns any Axios/network error into one predictable shape for the UI.
// Backend errors look like { message, errors?: string[] }.
export function parseApiError(error) {
  if (error?.response) {
    const { status, data } = error.response
    const details = Array.isArray(data?.errors) ? data.errors : []
    return { status, message: data?.message || `Request failed (${status})`, details, isNetwork: false }
  }
  if (error?.code === 'ECONNABORTED') {
    return { status: 0, message: 'The server took too long to respond. Please try again.', details: [], isNetwork: true }
  }
  if (error?.request) {
    return {
      status: 0,
      message: 'Cannot reach the server. Check that the backend is running and VITE_API_URL is correct.',
      details: [],
      isNetwork: true,
    }
  }
  return { status: 0, message: error?.message || 'Something went wrong.', details: [], isNetwork: false }
}

// Full readable text (message plus validation details) for toasts and form banners.
export function getErrorMessage(error) {
  const { message, details } = parseApiError(error)
  return details.length ? `${message}: ${details.join('; ')}` : message
}
