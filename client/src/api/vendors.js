import client from './client'

// GET /vendors?search=
export const getVendors = (params) => client.get('/vendors', { params }).then((r) => r.data)
export const getVendor = (id) => client.get(`/vendors/${id}`).then((r) => r.data)
export const createVendor = (body) => client.post('/vendors', body).then((r) => r.data)
export const updateVendor = (id, body) => client.put(`/vendors/${id}`, body).then((r) => r.data)
export const deleteVendor = (id) => client.delete(`/vendors/${id}`).then((r) => r.data)
// GET /vendors/:id/purchases -> { data: { vendor, summary, products, recent } } built from STOCK_IN records
export const getVendorPurchases = (id) => client.get(`/vendors/${id}/purchases`).then((r) => r.data)
