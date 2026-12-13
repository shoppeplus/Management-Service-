import { BookmarkCheck, Braces, Check, Download, FileSpreadsheet, FileText } from 'lucide-react'

export type ExportFileFormat = 'xlsx' | 'csv' | 'json'

const FORMAT_OPTIONS: {
  value: ExportFileFormat
  label: string
  hint: string
  Icon: typeof FileSpreadsheet
}[] = [
  {
    value: 'xlsx',
    label: 'Excel (.xlsx)',
    hint: 'Xuất tất cả bảng đã chọn ra file Excel đa sheet',
    Icon: FileSpreadsheet,
  },
  {
    value: 'csv',
    label: 'CSV (UTF-8)',
    hint: 'Xuất bảng đang xem trước ra CSV chuẩn UTF-8',
    Icon: FileText,
  },
  {
    value: 'json',
    label: 'JSON',
    hint: 'Xuất bảng đang xem trước ra JSON',
    Icon: Braces,
  },
]

export function ExportModalFooter({
  format,
  onFormatChange,
  busy,
  canExport,
  notice,
  onSaveColumns,
  close,
  onExport,
}: {
  format: ExportFileFormat
  onFormatChange: (format: ExportFileFormat) => void
  busy: boolean
  canExport: boolean
  notice: string
  onSaveColumns: () => void
  close: () => void
  onExport: () => void
}) {
  return (
    <footer className="inv-export-footer">
      <div className="inv-export-footer-left">
        <div className="inv-export-format-group" role="radiogroup" aria-label="Định dạng file">
          <span className="inv-export-format-caption">Định dạng:</span>
          <div className="inv-export-format-track">
            {FORMAT_OPTIONS.map(({ value, label, hint, Icon }) => {
              const active = format === value
              return (
                <button
                  key={value}
                  type="button"
                  role="radio"
                  aria-checked={active}
                  title={hint}
                  className="inv-export-format-pill"
                  data-active={active || undefined}
                  onClick={() => onFormatChange(value)}
                >
                  <Icon size={13.5} aria-hidden="true" />
                  <span>{label}</span>
                </button>
              )
            })}
          </div>
        </div>
        <button type="button" className="inv-export-save-btn" onClick={onSaveColumns}>
          <BookmarkCheck size={14} aria-hidden="true" />
          <span>Lưu cột yêu thích</span>
        </button>
        {notice && (
          <span className="inv-export-toast" role="status">
            <Check size={13} aria-hidden="true" />
            <span>{notice}</span>
          </span>
        )}
      </div>
      <div className="inv-export-footer-right">
        <button type="button" className="button button-secondary" disabled={busy} onClick={close}>
          Hủy
        </button>
        <button
          type="button"
          className="button button-primary"
          disabled={!canExport || busy}
          onClick={onExport}
        >
          <Download size={15} aria-hidden="true" />
          {busy ? 'Đang xuất…' : 'Xuất file'}
        </button>
      </div>
    </footer>
  )
}
