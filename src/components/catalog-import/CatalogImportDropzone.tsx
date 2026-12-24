import type { ChangeEvent, DragEvent, RefObject } from 'react'
import { Download, FileSpreadsheet, UploadCloud, X } from 'lucide-react'
import { useI18n } from '../../i18n'
import { ciDropzoneClass } from './classes'

export function CatalogImportDropzone({
  fileInputRef,
  fileName,
  dragging,
  totalRows,
  validCount,
  warningCount,
  errorCount,
  onDraggingChange,
  onChooseFile,
  onDropFile,
  onClearFile,
  onDownloadTemplate,
}: {
  fileInputRef: RefObject<HTMLInputElement | null>
  fileName: string
  dragging: boolean
  totalRows: number
  validCount: number
  warningCount: number
  errorCount: number
  onDraggingChange: (dragging: boolean) => void
  onChooseFile: (event: ChangeEvent<HTMLInputElement>) => void
  onDropFile: (event: DragEvent<HTMLDivElement>) => void
  onClearFile: () => void
  onDownloadTemplate: () => void
}) {
  const { t } = useI18n()

  return (
    <div className="flex flex-col gap-2">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-[12.5px] font-semibold text-[#334155]">
          {t('Tệp Excel (.xlsx)', 'Excel file (.xlsx)')}
        </span>
        <button
          type="button"
          className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-[#e2e8f0] bg-white px-2.5 py-1 text-[12px] font-semibold text-[#4f46e5] transition-colors hover:border-[#c7d2fe] hover:bg-[#eef2ff]"
          onClick={onDownloadTemplate}
        >
          <Download size={14} aria-hidden="true" />
          {t('Tải file mẫu (.xlsx)', 'Download template (.xlsx)')}
        </button>
      </div>

      <div
        className={ciDropzoneClass(dragging, Boolean(fileName))}
        onDragOver={(event) => {
          event.preventDefault()
          onDraggingChange(true)
        }}
        onDragLeave={() => onDraggingChange(false)}
        onDrop={onDropFile}
      >
        <input
          ref={fileInputRef}
          id="catalog-import-file"
          type="file"
          accept=".xlsx"
          aria-label={t('Chọn file .xlsx', 'Choose .xlsx file')}
          className="sr-only"
          onChange={onChooseFile}
        />
        {fileName ? (
          <div className="flex w-full flex-wrap items-center justify-between gap-3 text-left">
            <div className="flex min-w-0 items-center gap-3">
              <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-[#eef2ff] text-[#4f46e5]">
                <FileSpreadsheet size={20} aria-hidden="true" />
              </span>
              <div className="min-w-0">
                <strong className="block truncate text-[13.5px] font-semibold text-[#0f172a]">
                  {fileName}
                </strong>
                <span className="text-[12px] text-[#64748b]" role="status">
                  {totalRows
                    ? t(
                        `${totalRows} dòng · ${validCount} hợp lệ${warningCount ? ` · ${warningCount} cảnh báo` : ''}${errorCount ? ` · ${errorCount} lỗi` : ''}`,
                        `${totalRows} rows · ${validCount} valid${warningCount ? ` · ${warningCount} warnings` : ''}${errorCount ? ` · ${errorCount} errors` : ''}`,
                      )
                    : t('Chưa có dữ liệu hợp lệ', 'No valid rows loaded')}
                </span>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <label
                htmlFor="catalog-import-file"
                className="inline-flex h-8 cursor-pointer items-center rounded-lg border border-[#dce1eb] bg-white px-3 text-[12px] font-semibold text-[#334155] hover:border-[#b9c2d4] hover:bg-[#f8fafc]"
              >
                {t('Đổi file', 'Change file')}
              </label>
              <button
                type="button"
                className="grid size-8 cursor-pointer place-items-center rounded-lg border border-transparent text-[#64748b] hover:bg-[#fee2e2] hover:text-[#be123c]"
                aria-label={t('Xóa file đã chọn', 'Clear selected file')}
                onClick={onClearFile}
              >
                <X size={15} aria-hidden="true" />
              </button>
            </div>
          </div>
        ) : (
          <>
            <span className="grid size-10 place-items-center rounded-xl bg-[#eef2ff] text-[#574bc9]">
              <UploadCloud size={20} aria-hidden="true" />
            </span>
            <div className="space-y-0.5">
              <p className="m-0 text-[13.5px] font-semibold text-[#1e293b]">
                {t('Kéo thả file Excel vào đây', 'Drop your Excel file here')}
              </p>
              <p className="m-0 text-[12px] text-[#64748b]">
                {t(
                  'Hỗ trợ file .xlsx theo mẫu (tối đa 10 MB)',
                  'Supports template .xlsx files (up to 10 MB)',
                )}
              </p>
            </div>
            <label
              htmlFor="catalog-import-file"
              className="mt-1 inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-lg border border-[#d4daf0] bg-white px-4 text-[12.5px] font-semibold text-[#4f46e5] shadow-[0_1px_2px_rgba(15,23,42,0.04)] transition-colors hover:border-[#818cf8] hover:bg-[#f5f3ff]"
            >
              {t('Chọn file từ máy', 'Browse file')}
            </label>
          </>
        )}
      </div>
    </div>
  )
}
