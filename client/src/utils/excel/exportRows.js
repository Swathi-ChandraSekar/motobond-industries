// Pure helpers that turn API records into spreadsheet rows. No I/O, so they are easy to test.

export const PRODUCTS_FILE = 'Motobond_Products.xlsx'
export const HISTORY_FILE = 'Motobond_Inventory_History.xlsx'

const blank = (v) => (v === null || v === undefined ? '' : v)
const num = (v) => (v === null || v === undefined || v === '' || Number.isNaN(Number(v)) ? '' : Number(v))

const TYPE_LABELS = { STOCK_IN: 'Stock In', CUT: 'Cut', ADJUSTMENT: 'Adjustment' }

// Excel stores dates without a timezone. Shift by the offset so the cell shows the user's local time.
export function toExcelLocalDate(value) {
  if (!value) return ''
  const d = new Date(value)
  if (Number.isNaN(d.getTime())) return ''
  return new Date(d.getTime() - d.getTimezoneOffset() * 60000)
}

/** Column definitions: header text, row key, width (characters) and optional Excel number format. */
export const productColumns = [
  { header: 'Product Name', key: 'name', width: 34 },
  { header: 'SKU', key: 'sku', width: 18 },
  { header: 'Category', key: 'category', width: 20 },
  { header: 'Width', key: 'width', width: 12, numFmt: 'General" mm"' },
  { header: 'Thickness', key: 'thickness', width: 12, numFmt: 'General" mm"' },
  { header: 'Standard Roll Length', key: 'standardRollLength', width: 22, numFmt: '#,##0.##" m"' },
  { header: 'Purchase Price', key: 'purchasePrice', width: 16, numFmt: '"₹"#,##0.00' },
  { header: 'Selling Price', key: 'sellingPrice', width: 16, numFmt: '"₹"#,##0.00' },
  { header: 'Minimum Stock', key: 'minimumStock', width: 16, numFmt: '#,##0" rolls"' },
  { header: 'Active Status', key: 'status', width: 14 },
]

export const historyColumns = [
  { header: 'Transaction Date & Time', key: 'createdAt', width: 24, numFmt: 'dd-mmm-yyyy hh:mm:ss' },
  { header: 'Product Name', key: 'productName', width: 34 },
  { header: 'SKU', key: 'sku', width: 18 },
  { header: 'Roll ID', key: 'rollId', width: 18 },
  { header: 'Vendor Name', key: 'vendorName', width: 26 },
  { header: 'Transaction Type', key: 'type', width: 18 },
  { header: 'Quantity', key: 'quantity', width: 14, numFmt: '#,##0.00" m"' },
  { header: 'Notes', key: 'notes', width: 44 },
]

export const productRow = (p) => ({
  name: blank(p?.name),
  sku: blank(p?.sku),
  category: blank(p?.category),
  width: num(p?.width),
  thickness: num(p?.thickness),
  standardRollLength: num(p?.standardRollLength),
  purchasePrice: num(p?.purchasePrice),
  sellingPrice: num(p?.sellingPrice),
  minimumStock: num(p?.minimumStock),
  status: p?.isActive ? 'Active' : 'Inactive',
})

// Product / roll / vendor details arrive already populated on each movement; deleted or missing
// references come through as null and become blank cells.
export const movementRow = (m) => ({
  createdAt: toExcelLocalDate(m?.createdAt),
  productName: blank(m?.productName),
  sku: blank(m?.sku),
  rollId: blank(m?.rollId),
  vendorName: blank(m?.vendorName),
  type: TYPE_LABELS[m?.type] || blank(m?.type),
  quantity: num(m?.quantity),
  notes: blank(m?.notes),
})
