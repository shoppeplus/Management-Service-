import { Download, FileSpreadsheet, FileText, Braces } from 'lucide-react'
import { useI18n } from '../../../i18n'
import { datasetLabels, type ExportDatasetKey } from './exportSchema'

export type ExportFileFormat = 'xlsx' | 'csv' | 'json'

type Props = {
  format: ExportFileFormat
  selectedCount: number
  activeDataset: ExportDatasetKey
  busy: boolean
  canExport: boolean
  notice: string
  error: string
  close: () => void
  onExport: () => void
}

export function ExportModalFooter({
  format,
  selectedCount,
  activeDataset,
  busy,
  canExport,
  notice,
  error,
  close,
  onExport,
}: Props) {
  const { t } = useI18n()
  const [Icon, label] = (
    { xlsx: [FileSpreadsheet, 'Excel'], csv: [FileText, 'CSV'], json: [Braces, 'JSON'] } as const
  )[format]
  const summary =
    format === 'xlsx'
      ? t(
          `Xuất ${selectedCount} bảng dữ liệu`,
          `Export ${selectedCount} data ${selectedCount === 1 ? 'sheet' : 'sheets'}`,
        )
      : t(
          `Chỉ xuất bảng ${datasetLabels[activeDataset]}`,
          `Export only ${datasetLabels[activeDataset]}`,
        )
  return (
    <footer className="flex flex-none flex-wrap items-center justify-between gap-[10px] border-t border-surface-border px-6 py-[14px] max-[600px]:px-[14px] max-[600px]:py-3">
      <div className="flex items-center gap-[10px] text-[13px] text-[#585c72] max-[600px]:text-[12px]">
        <Icon size={17} className="text-[#787f99]" aria-hidden="true" />
        <span>{summary}</span>
      </div>
      <div className="flex items-center gap-[10px] max-[600px]:w-full">
        <button
          type="button"
          className="button button-secondary !min-h-[40px] !px-[18px]"
          disabled={busy}
          onClick={close}
        >
          {t('Hủy', 'Cancel')}
        </button>
        <button
          type="button"
          className="button button-primary !min-h-[40px] !px-[18px] max-[600px]:flex-1"
          disabled={!canExport || busy}
          onClick={onExport}
        >
          <Download size={16} aria-hidden="true" />
          {busy ? t('Đang xuất…', 'Exporting…') : t(`Xuất ${label}`, `Export ${label}`)}
        </button>
      </div>
      {error ? (
        <div
          className="max-h-[15dvh] w-full overflow-auto text-[13px] text-[#aa2730] [overflow-wrap:anywhere]"
          role="alert"
        >
          {error}
        </div>
      ) : (
        notice && (
          <div className="w-full text-[13px] text-[#15734b] [overflow-wrap:anywhere]" role="status">
            {notice}
          </div>
        )
      )}
    </footer>
  )
}
