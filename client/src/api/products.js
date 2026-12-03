import client from './client'

// GET /products?search=&category=&isActive=true|false
export const getProducts = (params) => client.get('/products', { params }).then((r) => r.data)
export const getProduct = (id) => client.get(`/products/${id}`).then((r) => r.data)
export const createProduct = (body) => client.post('/products', body).then((r) => r.data)
export const updateProduct = (id, body) => client.put(`/products/${id}`, body).then((r) => r.data)
// Default is a soft deactivate; pass { permanent: true } only when truly deleting.
export const deleteProduct = (id, params) => client.delete(`/products/${id}`, { params }).then((r) => r.data)
