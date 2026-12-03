import Loader from './Loader'
import EmptyState from './EmptyState'

/**
 * Reusable table.
 * columns: [{ key, header, render?(row), align?: 'left'|'right', className? , hideOnMobile? }]
 * rows:    array of objects; rowKey: field name or function returning a unique key
 */
export default function DataTable({
  columns,
  rows,
  rowKey = 'id',
  loading = false,
  emptyTitle = 'No records found',
  emptyDescription,
  onRowClick,
  rowClassName,
}) {
  if (loading) return <Loader />
  if (!rows?.length) return <EmptyState title={emptyTitle} description={emptyDescription} />

  const getKey = typeof rowKey === 'function' ? rowKey : (r) => r[rowKey]
  return (
    <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white">
      <table className="min-w-full divide-y divide-slate-200 text-sm">
        <thead className="bg-slate-50">
          <tr>
            {columns.map((c) => (
              <th key={c.key} scope="col" className={`whitespace-nowrap px-4 py-3 text-xs font-semibold uppercase tracking-wide text-slate-500 ${c.align === 'right' ? 'text-right' : 'text-left'} ${c.hideOnMobile ? 'hidden md:table-cell' : ''}`}>
                {c.header}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-100">
          {rows.map((row) => (
            <tr key={getKey(row)} onClick={onRowClick ? () => onRowClick(row) : undefined} className={`${onRowClick ? 'cursor-pointer' : ''} ${rowClassName ? rowClassName(row) : ''} hover:bg-slate-50`}>
              {columns.map((c) => (
                <td key={c.key} className={`px-4 py-3 text-slate-700 ${c.align === 'right' ? 'text-right tabular-nums' : ''} ${c.hideOnMobile ? 'hidden md:table-cell' : ''} ${c.className || ''}`}>
                  {c.render ? c.render(row) : row[c.key]}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}
