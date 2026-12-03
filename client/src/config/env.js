// Single place that reads environment variables. Only VITE_* values reach the browser,
// so never put secrets or database credentials here.
//
// VITE_API_URL is read when the site is BUILT and must end with /api,
// e.g. https://your-service.onrender.com/api (set it in Vercel, then redeploy to change it).
// The localhost address is a convenience for `npm run dev` only. A production build never falls back
// to it: a deployed site would otherwise call each visitor's own computer. If the variable is missing
// in production, API_URL is empty and requests fail with a clear message (see api/client.js).
const configuredApiUrl = (import.meta.env.VITE_API_URL || '').trim()
export const API_URL = (configuredApiUrl || (import.meta.env.DEV ? 'http://localhost:5000/api' : '')).replace(/\/+$/, '')
export const COMPANY_NAME = 'Motobond Industries'
