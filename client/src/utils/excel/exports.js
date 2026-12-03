import { fetchAllProducts, fetchAllTransactions } from '../../api/exportData'
import { downloadXlsx } from './downloadXlsx'
import { HISTORY_FILE, PRODUCTS_FILE, historyColumns, movementRow, productColumns, productRow } from './exportRows'

export async function exportProducts() {
  const products = await fetchAllProducts()
  await downloadXlsx({ fileName: PRODUCTS_FILE, sheetName: 'Products', columns: productColumns, rows: products.map(productRow) })
  return { count: products.length, fileName: PRODUCTS_FILE, label: 'products' }
}

// filters: the same search/type/from/to params the History page is currently using.
export async function exportHistory(filters = {}) {
  const movements = await fetchAllTransactions(filters)
  await downloadXlsx({ fileName: HISTORY_FILE, sheetName: 'Inventory History', columns: historyColumns, rows: movements.map(movementRow) })
  return { count: movements.length, fileName: HISTORY_FILE, label: 'records' }
}
