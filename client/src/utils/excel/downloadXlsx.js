// Builds a real .xlsx workbook in the browser and triggers a download.
// ExcelJS is loaded on demand so it never adds weight to the website or normal portal pages.

export async function downloadXlsx({ fileName, sheetName, columns, rows }) {
  const { default: ExcelJS } = await import('exceljs')
  const wb = new ExcelJS.Workbook()
  wb.creator = 'Motobond Industries'
  wb.created = new Date()

  const ws = wb.addWorksheet(sheetName, { views: [{ state: 'frozen', ySplit: 1 }] })
  ws.columns = columns.map((c) => ({ header: c.header, key: c.key, width: c.width }))
  ws.addRows(rows)

  // Header row: bold white on charcoal.
  const header = ws.getRow(1)
  header.height = 22
  header.eachCell((cell) => {
    cell.font = { bold: true, color: { argb: 'FFFFFFFF' } }
    cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF29292D' } }
    cell.alignment = { vertical: 'middle' }
  })
  // Number formats per column (skip the header row).
  columns.forEach((c, i) => {
    if (c.numFmt) ws.getColumn(i + 1).eachCell((cell, rowNumber) => { if (rowNumber > 1) cell.numFmt = c.numFmt })
  })
  ws.autoFilter = { from: { row: 1, column: 1 }, to: { row: 1, column: columns.length } }

  const buffer = await wb.xlsx.writeBuffer()
  const blob = new Blob([buffer], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = fileName
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}
