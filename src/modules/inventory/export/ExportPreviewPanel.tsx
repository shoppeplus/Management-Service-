import { AlertTriangle, RefreshCw } from 'lucide-react'
import { datasetLabels, type ExportDatasetKey, type ExportRow } from './exportSchema'
import { ExportPreviewTable } from './ExportPreviewTable'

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
    <section className="inv-export-preview-card">
      <div className="inv-export-preview-head">
        <div className="inv-export-preview-tabs" role="tablist" aria-label="Bảng xem trước">
          {selected.map((dataset) => (
            <button
              type="button"
              role="tab"
              aria-selected={dataset === activeDataset}
              key={dataset}
              onClick={() => onActiveDatasetChange(dataset)}
            >
              {datasetLabels[dataset]}
            </button>
          ))}
        </div>
        <span className="inv-export-preview-meta">
          {previewLoading
            ? 'Đang tải bản xem trước…'
            : previewError
              ? 'Chưa tải được xem trước'
              : `Xem trước ${rows.length} / ${new Intl.NumberFormat('vi-VN').format(totalRows)} dòng khớp`}
        </span>
      </div>

      {previewError ? (
        <div className="inv-export-error" role="alert">
          <div className="inv-export-error-text">
            <AlertTriangle size={16} aria-hidden="true" />
            <div>
              <strong>{previewError}</strong>
              {previewError.includes('API không tồn tại') && (
                <small>
                  Tiến trình máy chủ kho đang chạy chưa nạp route mới — hãy khởi động lại{' '}
                  <code>npm run server:inventory</code> rồi bấm Thử lại.
                </small>
              )}
            </div>
          </div>
          <button type="button" className="inv-export-retry-btn" onClick={onRetry}>
            <RefreshCw size={13} aria-hidden="true" />
            Thử lại
          </button>
        </div>
      ) : (
        <ExportPreviewTable
          dataset={activeDataset}
          columns={columns}
          rows={rows}
          totalRows={totalRows}
          loading={previewLoading}
        />
      )}

      {truncated && (
        <p className="inv-export-note" role="status">
          Bảng vượt quá 10.000 dòng; file xuất sẽ ghi chú dữ liệu đã giới hạn an toàn.
        </p>
      )}
    </section>
  )
}
