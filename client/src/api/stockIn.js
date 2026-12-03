import client from './client'

// POST /stock-in
// body: { productId, vendorId, numberOfRolls, lengthPerRoll, rollIds? }
export const createStockIn = (body) => client.post('/stock-in', body).then((r) => r.data)
