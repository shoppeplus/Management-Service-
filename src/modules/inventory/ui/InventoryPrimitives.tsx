import type { ReactNode } from 'react'

export function Panel({
  title,
  children,
  action,
}: {
  title: string
  children: ReactNode
  action?: ReactNode
}) {
  return (
    <section className="inv-panel">
      <header>
        <h2>{title}</h2>
        {action}
      </header>
      {children}
    </section>
  )
}

export function Table({
  columns,
  layout,
  children,
  empty,
}: {
  columns: string[]
  layout?: 'stock' | 'documents' | 'orders' | 'requests' | 'ledger' | 'log' | 'operations'
  children: ReactNode
  empty?: string
}) {
  return (
    <div
      className="inv-table-scroll"
      data-records={layout}
      style={
        layout
          ? Object.fromEntries(
              columns.map((label, index) => [`--column-${index + 1}`, JSON.stringify(label)]),
            )
          : undefined
      }
    >
      <table className="inv-table">
        <thead>
          <tr>
            {columns.map((column, index) => (
              <th key={`${index}-${column}`} scope="col">
                {column}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {empty ? (
            <tr>
              <td className="inv-empty" colSpan={columns.length}>
                {empty}
              </td>
            </tr>
          ) : (
            children
          )}
        </tbody>
      </table>
    </div>
  )
}
