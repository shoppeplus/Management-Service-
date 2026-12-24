import { useEffect, useRef, useState } from 'react'
import type { ChangeEvent, DragEvent } from 'react'
import { AlertCircle, CheckCircle2, ShieldCheck } from 'lucide-react'
import { Modal } from '../shared'
import { useI18n } from '../../i18n'
import { CatalogFileError } from '../../lib/catalogFileError'
import { readCatalogWorkbook } from '../../lib/excelCatalogCodec'
import { rowsFromSheet, validateCatalogRows } from '../../lib/excelCatalogValidator'
import type {
  CatalogImportMode,
  ExistingCatalogSku,
  ValidatedCatalogRow,
} from '../../lib/excelCatalogValidator'
import type { CategoryBranch } from '../../types/productCatalog'
import { createImportBatch } from './api'
import { CatalogImportDropzone } from './CatalogImportDropzone'
import { CatalogImportPreview } from './CatalogImportPreview'
import { CatalogImportSetupStep } from './CatalogImportSetupStep'
import type { ImportBatch, ImportWarehouse } from './types'
import { createIssuesWorkbook, createTemplateWorkbook, downloadWorkbook } from './workbookActions'
import { ciBodyClass, ciErrorClass, ciFooterClass, ciModalClass, ciScrollClass } from './classes'

export function CatalogImportWizard({
  warehouses,
  categories,
  existingSkus,
  onClose,
  onSubmitted,
}: {
  warehouses: ImportWarehouse[]
  categories: CategoryBranch[]
  existingSkus: ExistingCatalogSku[]
  onClose: () => void
  onSubmitted?: (batch: ImportBatch) => void
}) {
  const { t } = useI18n()
  const activeWarehouses = warehouses.filter((item) => Boolean(item.active))
  const [mode, setMode] = useState<CatalogImportMode>('opening_stock')
  const [warehouseId, setWarehouseId] = useState(activeWarehouses[0]?.id ?? '')
  const currentRead = useRef(0)
  const fileInputRef = useRef<HTMLInputElement>(null)
  const rawRowsRef = useRef<ReturnType<typeof rowsFromSheet> | null>(null)
  const [fileName, setFileName] = useState('')
  const [dragging, setDragging] = useState(false)
  const [skipErrors, setSkipErrors] = useState(false)
  const [rows, setRows] = useState<ValidatedCatalogRow[]>([])
  const [batch, setBatch] = useState<ImportBatch | null>(null)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  const errorCount = rows.filter((row) => row.severity === 'error').length
  const warningCount = rows.filter((row) => row.severity === 'warning').length
  const validCount = rows.length - errorCount - warningCount
  const eligibleCount = validCount + warningCount

  useEffect(() => {
    if (!rawRowsRef.current) return
    const result = validateCatalogRows(rawRowsRef.current, mode, categories, existingSkus)
    setRows(result.rows)
  }, [categories, existingSkus, mode])

  const downloadTemplate = () => {
    downloadWorkbook(
      createTemplateWorkbook(activeWarehouses, categories),
      'Ommi-X-mau-import-kho.xlsx',
    )
  }

  const processFile = async (file: File | undefined) => {
    const read = ++currentRead.current
    rawRowsRef.current = null
    setSkipErrors(false)
    setRows([])
    setFileName(file?.name ?? '')
    setError('')
    if (!file) return
    if (file.size > 10 * 1024 * 1024) {
      setError(t('File vượt quá giới hạn 10 MB.', 'The file exceeds the 10 MB limit.'))
      return
    }
    if (!/\.xlsx$/i.test(file.name)) {
      setError(t('Chỉ nhận file Excel định dạng .xlsx.', 'Please select a .xlsx Excel file.'))
      return
    }
    try {
      const bytes = await file.arrayBuffer()
      if (currentRead.current !== read) return
      const workbook = readCatalogWorkbook(bytes)
      const rawRows = rowsFromSheet(workbook.sheets[0].rows)
      rawRowsRef.current = rawRows
      const result = validateCatalogRows(rawRows, mode, categories, existingSkus)
      setRows(result.rows)
      if (!result.rows.length)
        setError(t('File chưa có dòng sản phẩm.', 'The file has no product rows.'))
    } catch (cause) {
      if (currentRead.current !== read) return
      const fileError = cause instanceof CatalogFileError ? cause : new CatalogFileError('invalid')
      setError(t(...fileError.translations))
    }
  }

  const chooseFile = (event: ChangeEvent<HTMLInputElement>) => {
    void processFile(event.currentTarget.files?.[0])
  }

  const handleDrop = (event: DragEvent<HTMLDivElement>) => {
    event.preventDefault()
    setDragging(false)
    void processFile(event.dataTransfer.files?.[0])
  }

  const clearFile = () => {
    currentRead.current++
    rawRowsRef.current = null
    setSkipErrors(false)
    setFileName('')
    setRows([])
    setError('')
    if (fileInputRef.current) fileInputRef.current.value = ''
  }

  const downloadIssues = () => {
    downloadWorkbook(
      createIssuesWorkbook(activeWarehouses, categories, rows),
      'Ommi-X-dong-can-xem-lai.xlsx',
    )
  }

  const canSubmit = Boolean(
    warehouseId && activeWarehouses.length && eligibleCount > 0 && (errorCount === 0 || skipErrors),
  )

  const submit = async () => {
    if (busy || !canSubmit) return
    setBusy(true)
    setError('')
    try {
      const eligibleRows = rows.filter((row) => row.severity !== 'error')
      const created = await createImportBatch(
        {
          warehouseId,
          fileName,
          importMode: mode,
          note: '',
          rows: eligibleRows.map((row) => row.data),
        },
        eligibleRows,
      )
      setBatch(created)
      onSubmitted?.(created)
    } catch (cause) {
      setError(
        cause instanceof Error
          ? cause.message
          : t('Không gửi được lô nhập để duyệt.', 'Unable to submit the import batch.'),
      )
    } finally {
      setBusy(false)
    }
  }

  return (
    <Modal
      title={t('Nhập hàng từ Excel', 'Import from Excel')}
      wide
      onClose={() => {
        if (!busy) onClose()
      }}
      className={ciModalClass}
    >
      <div className={ciBodyClass}>
        <div className={ciScrollClass}>
          {batch ? (
            <section
              className="flex flex-col items-center gap-3 rounded-2xl border border-[#bbf7d0] bg-[#f0fdf4] px-6 py-8 text-center"
              role="status"
            >
              <span className="grid size-12 place-items-center rounded-full bg-[#dcfce7] text-[#15803d]">
                <CheckCircle2 size={26} aria-hidden="true" />
              </span>
              <h3 className="m-0 text-[16px] font-bold text-[#14532d]">
                {t('Đã gửi lô nhập chờ duyệt', 'Import batch submitted for review')}
              </h3>
              <p className="m-0 text-[13px] font-medium text-[#166534]">
                {batch.fileName} · {batch.totalRows} {t('dòng sản phẩm', 'product rows')}
              </p>
              <p className="m-0 max-w-md text-[12.5px] leading-relaxed text-[#166534]/80">
                {t(
                  'Tồn kho và danh mục chưa thay đổi cho tới khi người có quyền phê duyệt lô nhập này.',
                  'Inventory and catalog remain unchanged until an authorized reviewer approves this batch.',
                )}
              </p>
            </section>
          ) : (
            <>
              <CatalogImportSetupStep
                mode={mode}
                onModeChange={setMode}
                warehouseId={warehouseId}
                onWarehouseChange={setWarehouseId}
                activeWarehouses={activeWarehouses}
              />

              <CatalogImportDropzone
                fileInputRef={fileInputRef}
                fileName={fileName}
                dragging={dragging}
                totalRows={rows.length}
                validCount={validCount}
                warningCount={warningCount}
                errorCount={errorCount}
                onDraggingChange={setDragging}
                onChooseFile={chooseFile}
                onDropFile={handleDrop}
                onClearFile={clearFile}
                onDownloadTemplate={downloadTemplate}
              />

              {error && (
                <p className={ciErrorClass} role="alert">
                  <AlertCircle size={16} className="mt-0.5 shrink-0" aria-hidden="true" />
                  <span>{error}</span>
                </p>
              )}

              <CatalogImportPreview
                mode={mode}
                rows={rows}
                validCount={validCount}
                warningCount={warningCount}
                errorCount={errorCount}
                skipErrors={skipErrors}
                onSkipErrorsChange={setSkipErrors}
                onSwitchToUpdate={() => {
                  setSkipErrors(false)
                  setMode('update_catalog')
                }}
                onDownloadIssues={downloadIssues}
              />
            </>
          )}
        </div>

        <footer className={ciFooterClass}>
          <span className="flex items-center gap-1.5 text-[12px] text-[#64748b]">
            {!batch && (
              <>
                <ShieldCheck size={14} className="shrink-0 text-[#574bc9]" aria-hidden="true" />
                {errorCount > 0 && !skipErrors ? (
                  <span className="font-medium text-[#be123c]">
                    {eligibleCount > 0
                      ? t(
                          'Sửa lỗi đỏ hoặc tick bỏ qua dòng lỗi để gửi.',
                          'Fix red errors or skip error rows to submit.',
                        )
                      : t(
                          'Vui lòng sửa các dòng lỗi đỏ trước khi gửi.',
                          'Fix red errors to submit.',
                        )}
                  </span>
                ) : (
                  <span>
                    {skipErrors && errorCount > 0
                      ? t(
                          `Sẽ chỉ gửi ${eligibleCount} dòng hợp lệ (bỏ qua ${errorCount} dòng lỗi).`,
                          `Will submit ${eligibleCount} eligible rows (skipping ${errorCount} errors).`,
                        )
                      : t(
                          'Tồn kho chỉ cập nhật sau khi lô được duyệt.',
                          'Stock updates only after approval.',
                        )}
                  </span>
                )}
              </>
            )}
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              className="button button-secondary"
              disabled={busy}
              onClick={onClose}
            >
              {t('Đóng', 'Close')}
            </button>
            {!batch && (
              <button
                type="button"
                className="button button-primary"
                disabled={!canSubmit || busy}
                onClick={() => void submit()}
              >
                {busy ? t('Đang gửi…', 'Submitting…') : t('Gửi duyệt nhập kho', 'Submit import')}
              </button>
            )}
          </div>
        </footer>
      </div>
    </Modal>
  )
}
