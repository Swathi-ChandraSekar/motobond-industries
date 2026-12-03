import client from './client'

// GET /inventory?search=&category=&isActive=  -> { count, totals, data }
export const getInventory = (params) => client.get('/inventory', { params }).then((r) => r.data)
// GET /inventory/:productId?status=available|damaged|exhausted|all -> { data: { product, summary, rolls } }
export const getProductInventory = (productId, params) =>
  client.get(`/inventory/${productId}`, { params }).then((r) => r.data)
// GET /low-stock -> { count, data }
export const getLowStock = () => client.get('/low-stock').then((r) => r.data)
