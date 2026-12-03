import client from './client'

// GET /dashboard?recentLimit=10
export const getDashboard = (params) => client.get('/dashboard', { params }).then((r) => r.data)
// GET /health (used for the connection check)
export const getHealth = () => client.get('/health').then((r) => r.data)
