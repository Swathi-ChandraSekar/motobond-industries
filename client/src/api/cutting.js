import client from './client'

/**
 * Record a tape cut.  POST /cutting
 * Body: { productId, rollId, cutLength, notes? }
 *   productId : the product's database id
 *   rollId    : the roll's HUMAN roll ID (e.g. "MB-PE-10-A1B2C3-001"), NOT its database id
 *   cutLength : metres, > 0, at most 2 decimals
 * Resolves with { message, data: { roll, transaction } } where `roll` is the updated roll.
 */
export const createCut = ({ productId, rollId, cutLength, notes }) =>
  client.post('/cutting', { productId, rollId, cutLength, ...(notes ? { notes } : {}) }).then((r) => r.data)
