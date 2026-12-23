import { Table2 } from 'lucide-react'
import { datasetLabels, type ExportDatasetKey, type ExportRow } from './exportSchema'
import { exportEmptyClass, exportTableScrollClass } from './classes'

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
  loading: boolean
}) {
  return (
    <section aria-label={`Xem trước ${datasetLabels[dataset]}`}>
      {loading ? (
        <div className={exportEmptyClass} role="status">
          Đang tải dữ liệu…
        </div>
      ) : columns.length === 0 ? (
        <div className={exportEmptyClass}>
          <Table2 size={20} aria-hidden="true" />
          <p>Mở “Chọn cột” và chọn ít nhất một cột để tiếp tục.</p>
        </div>
      ) : rows.length === 0 ? (
        <div className={exportEmptyClass}>
          <Table2 size={20} aria-hidden="true" />
          <p>Không có dòng dữ liệu nào khớp với bộ lọc hiện tại.</p>
        </div>
      ) : (
        <div className={exportTableScrollClass}>
          <table className="w-full border-collapse text-left text-[13px]">
            <thead>
              <tr>
                {columns.map((column) => (
                  <th
                    key={column.key}
                    scope="col"
                    className="sticky top-0 z-[1] border-b border-[#f0eef6] bg-[#f6f7fb] px-[14px] py-[11px] text-[12px] font-semibold whitespace-nowrap text-[#46415c] first:left-0 first:z-[2] first:shadow-[1px_0_var(--border)] max-[560px]:px-[10px] max-[560px]:py-[9px]"
                  >
                    {column.label}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map((row, index) => (
                <tr
                  key={`${String(row.id ?? row.sku ?? row.number ?? index)}-${index}`}
                  className="odd:bg-white even:bg-[#fbfcff] hover:!bg-[#f3f2fe]"
                >
                  {columns.map((column) => {
                    const raw = row[column.key]
                    const isNumber = typeof raw === 'number'
                    return (
                      <td
                        key={column.key}
                        className={`border-b border-[#f0eef6] px-[14px] py-[11px] whitespace-nowrap first:sticky first:left-0 first:max-w-[160px] first:overflow-hidden first:bg-inherit first:text-ellipsis first:shadow-[1px_0_var(--border)] max-[560px]:px-[10px] max-[560px]:py-[9px] ${isNumber ? 'text-right tabular-nums' : ''}`}
                      >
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
