import client from './client'

/**
 * GET /transactions?search=&type=&from=&to=&page=&limit=
 * Resolves with { count, total, page, limit, totalPages, data: movement[] }
 * Movement: { id, type, quantity, productName, sku, rollId, vendorName, notes, createdAt }
 */
export const getTransactions = (params) => client.get('/transactions', { params }).then((r) => r.data)
