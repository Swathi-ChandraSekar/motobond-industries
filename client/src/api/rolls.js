import client from './client'

// GET /rolls?rollId=...  -> the roll with product, vendor, lengths and status. Rejects with a 404 error if unknown.
export const lookupRoll = (rollId) => client.get('/rolls', { params: { rollId } }).then((r) => r.data.data)
