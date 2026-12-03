import { getProducts } from './products'
import { getTransactions } from './history'

/** Every product (the products endpoint returns the full list, not pages). */
export async function fetchAllProducts() {
  const res = await getProducts()
  return res?.data ?? []
}

// The history endpoint is paginated, so walk every page. Try the largest page size first and fall back
// if the server rejects it; use the totals the server reports so the result is never silently truncated.
const PAGE_SIZES = [100, 50, 20]
const MAX_PAGES = 2000

export async function fetchAllTransactions(filters = {}) {
  let first
  let limit
  for (const size of PAGE_SIZES) {
    try {
      first = await getTransactions({ ...filters, page: 1, limit: size })
      limit = size
      break
    } catch (err) {
      if (err.status !== 400 || size === PAGE_SIZES[PAGE_SIZES.length - 1]) throw err
    }
  }

  const byId = new Map()
  const add = (list) => (list || []).forEach((m, i) => byId.set(m.id ?? `${byId.size}-${i}`, m))
  add(first.data)
  const pages = Math.min(first.totalPages ?? 1, MAX_PAGES)
  for (let page = 2; page <= pages; page += 1) {
    add((await getTransactions({ ...filters, page, limit })).data)
  }

  if (typeof first.total === 'number' && byId.size < first.total) {
    throw new Error(`Export incomplete: received ${byId.size} of ${first.total} records. Please try again.`)
  }
  return [...byId.values()]
}
