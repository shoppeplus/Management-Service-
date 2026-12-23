import { AlertTriangle, RefreshCw } from 'lucide-react'
import { datasetLabels, type ExportDatasetKey, type ExportRow } from './exportSchema'
import { ExportPreviewTable } from './ExportPreviewTable'
import { exportPreviewTabBtnClass, exportScrollbarClass } from './classes'

export function ExportPreviewPanel({
  selected,
  activeDataset,
  onActiveDatasetChange,
  previewLoading,
  previewError,
  onRetry,
  rows,
  totalRows,
  columns,
  truncated,
}: {
  selected: ExportDatasetKey[]
  activeDataset: ExportDatasetKey
  onActiveDatasetChange: (dataset: ExportDatasetKey) => void
  previewLoading: boolean
  previewError: string
  onRetry: () => void
  rows: ExportRow[]
  totalRows: number
  columns: { key: string; label: string }[]
  truncated: boolean
}) {
  return (
    <section className="flex min-w-0 flex-col overflow-hidden rounded-[12px] border border-[#e6e3f1] bg-white">
      <div className="flex flex-wrap items-center justify-between gap-[10px] border-b border-[#efedf7] bg-white px-[14px] py-2 max-[560px]:gap-[6px] max-[560px]:p-2">
        <div
          className={`flex max-w-full items-center gap-[6px] overflow-x-auto ${exportScrollbarClass}`}
          role="tablist"
          aria-label="Bảng xem trước"
        >
          {selected.map((dataset) => (
            <button
              type="button"
              role="tab"
              className={exportPreviewTabBtnClass}
              aria-selected={dataset === activeDataset}
              key={dataset}
              onClick={() => onActiveDatasetChange(dataset)}
            >
              {datasetLabels[dataset]}
            </button>
          ))}
        </div>
        <span className="text-[12px] font-semibold text-[#67627d]">
          {!previewLoading &&
            !previewError &&
            (rows.length < totalRows
              ? `${rows.length} / ${new Intl.NumberFormat('vi-VN').format(totalRows)} dòng`
              : `${totalRows} dòng`)}
        </span>
      </div>

      {previewError ? (
        <div
          className="mx-3 my-[10px] flex items-center justify-between gap-3 rounded-[9px] border border-[#f3c8c2] bg-[#fff6f5] px-[13px] py-[10px] text-[12.5px] text-[#962f22] max-[560px]:flex-wrap"
          role="alert"
        >
          <div className="flex items-start gap-[9px]">
            <AlertTriangle size={16} className="mt-[1px] flex-none" aria-hidden="true" />
            <div className="grid gap-[3px]">
              <strong>
                {previewError.includes('API không tồn tại')
                  ? 'Máy chủ chưa hỗ trợ xuất dữ liệu kho. Vui lòng liên hệ quản trị viên.'
                  : previewError}
              </strong>
            </div>
          </div>
          <button
            type="button"
            className="inline-flex h-[31px] flex-none cursor-pointer items-center gap-[6px] rounded-[7px] border border-[#e6b4ad] bg-white px-[11px] text-[12px] font-semibold text-[#8f2c20] hover:bg-[#ffece9]"
            onClick={onRetry}
          >
            <RefreshCw size={13} aria-hidden="true" />
            Thử lại
          </button>
        </div>
      ) : (
        <ExportPreviewTable
          dataset={activeDataset}
          columns={columns}
          rows={rows}
          loading={previewLoading}
        />
      )}

      {truncated && (
        <p
          className="mx-3 mt-2 mb-[10px] rounded-[8px] border border-[#f1dfb6] bg-[#fffaf0] px-[11px] py-2 text-[12px] text-[#855a15]"
          role="status"
        >
          Bảng vượt quá 10.000 dòng. Tệp xuất sẽ ghi rõ giới hạn dữ liệu.
        </p>
      )}
    </section>
  )
}
