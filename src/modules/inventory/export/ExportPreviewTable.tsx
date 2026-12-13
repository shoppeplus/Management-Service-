import { Table2 } from 'lucide-react'
import { datasetLabels, type ExportDatasetKey, type ExportRow } from './exportSchema'

function display(value: unknown) {
  if (value === null || value === undefined || value === '') return '—'
  if (typeof value === 'boolean') return value ? 'Có' : 'Không'
  if (typeof value === 'number') return new Intl.NumberFormat('vi-VN').format(value)
  return String(value)
}

export function ExportPreviewTable({
  dataset,
  columns,
  rows,
  loading,
}: {
  dataset: ExportDatasetKey
  columns: { key: string; label: string }[]
  rows: ExportRow[]
  totalRows: number
  loading: boolean
}) {
  return (
    <section className="inv-export-preview" aria-label={`Xem trước ${datasetLabels[dataset]}`}>
      {columns.length === 0 ? (
        <div className="inv-export-empty">
          <Table2 size={20} aria-hidden="true" />
          <p>Chọn ít nhất một cột ở khung bên phải để xem trước dữ liệu xuất.</p>
        </div>
      ) : rows.length === 0 && !loading ? (
        <div className="inv-export-empty">
          <Table2 size={20} aria-hidden="true" />
          <p>Không có dòng dữ liệu nào khớp với bộ lọc hiện tại.</p>
        </div>
      ) : (
        <div className="inv-export-table-scroll">
          <table>
            <thead>
              <tr>
                {columns.map((column) => (
                  <th key={column.key} scope="col">
                    {column.label}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map((row, index) => (
                <tr key={`${String(row.id ?? row.sku ?? row.number ?? index)}-${index}`}>
                  {columns.map((column) => {
                    const raw = row[column.key]
                    const isNumber = typeof raw === 'number'
                    return (
                      <td key={column.key} className={isNumber ? 'is-num' : undefined}>
                        {display(raw)}
                      </td>
                    )
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  )
}
