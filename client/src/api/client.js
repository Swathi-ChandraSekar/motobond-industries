import axios from 'axios'
import { API_URL } from '../config/env'
import { parseApiError } from './errors'

// Central Axios instance used by every service file.
const client = axios.create({
  baseURL: API_URL,
  timeout: 15000,
  headers: { 'Content-Type': 'application/json' },
})

// A production build without VITE_API_URL has no backend address: say so clearly instead of calling the wrong host.
client.interceptors.request.use((config) => {
  if (!API_URL) {
    return Promise.reject(new Error('The API address is not configured. Set VITE_API_URL in the hosting settings and redeploy.'))
  }
  return config
})

// Reject with a normalised error so callers can read err.message / err.details / err.status.
client.interceptors.response.use(
  (response) => response,
  (error) => {
    const parsed = parseApiError(error)
    return Promise.reject(Object.assign(new Error(parsed.message), parsed))
  },
)

export default client
