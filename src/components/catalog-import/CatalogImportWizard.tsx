import { useRef, useState } from 'react'
import type { ChangeEvent } from 'react'
import { Download, FileSpreadsheet, ShieldCheck } from 'lucide-react'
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
import type { ImportBatch, ImportWarehouse } from './types'
import {
  catalogImportModes,
  createIssuesWorkbook,
  createTemplateWorkbook,
  downloadWorkbook,
} from './workbookActions'
import {
  ciBodyClass,
  ciErrorClass,
  ciModalClass,
  ciNoteClass,
  ciRowSeverityClass,
  ciStepClass,
  ciTableClass,
  ciTableWrapClass,
  ciWarningClass,
} from './classes'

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
  const [step, setStep] = useState(1)
  const [mode, setMode] = useState<CatalogImportMode>('opening_stock')
  const [warehouseId, setWarehouseId] = useState(activeWarehouses[0]?.id ?? '')
  const currentRead = useRef(0)
  const [fileName, setFileName] = useState('')
  const [rows, setRows] = useState<ValidatedCatalogRow[]>([])
  const [batch, setBatch] = useState<ImportBatch | null>(null)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const errorCount = rows.filter((row) => row.severity === 'error').length
  const warningCount = rows.filter((row) => row.severity === 'warning').length

  const downloadTemplate = () => {
    downloadWorkbook(
      createTemplateWorkbook(activeWarehouses, categories),
      'Ommi-X-mau-import-kho.xlsx',
    )
  }

  const chooseFile = async (event: ChangeEvent<HTMLInputElement>) => {
    const read = ++currentRead.current
    const file = event.currentTarget.files?.[0]
    setRows([])
    setFileName(file?.name ?? '')
    setError('')
    if (!file) return
    if (file.size > 10 * 1024 * 1024) {
      setError(t('File vượt quá giới hạn 10 MB.', 'The file exceeds the 10 MB limit.'))
      return
    }
    if (!/\.xlsx$/i.test(file.name)) {
      setError(t('Chỉ nhận file .xlsx theo mẫu 3 sheet.', 'Select a 3-sheet .xlsx template file.'))
      return
    }
    try {
      const bytes = await file.arrayBuffer()
      if (currentRead.current !== read) return
      const workbook = readCatalogWorkbook(bytes)
      const rawRows = rowsFromSheet(workbook.sheets[0].rows)
      const result = validateCatalogRows(rawRows, mode, categories, existingSkus)
      setRows(result.rows)
      if (!result.rows.length)
        setError(t('File chưa có dòng sản phẩm.', 'The file has no product rows.'))
    } catch (cause) {
      if (currentRead.current !== read) return
      const error = cause instanceof CatalogFileError ? cause : new CatalogFileError('invalid')
      setError(t(...error.translations))
    }
  }

  const downloadIssues = () => {
    downloadWorkbook(
      createIssuesWorkbook(activeWarehouses, categories, rows),
      'Ommi-X-dong-can-xem-lai.xlsx',
    )
  }

  const submit = async () => {
    if (busy || !warehouseId || !rows.length || errorCount) return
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
      setStep(4)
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
      title={t('Import Excel an toàn', 'Safe Excel import')}
      wide
      onClose={() => {
        if (!busy) onClose()
      }}
      className={ciModalClass}
    >
      <div className={ciBodyClass}>
        <ol
          className="m-0 grid list-none grid-cols-4 gap-[0.4rem] rounded-[0.8rem] border border-[#eeebf6] bg-[#f8f7fc] px-[0.7rem] py-[0.6rem] max-[640px]:grid-cols-2 max-[640px]:gap-[0.55rem]"
          aria-label={t('Các bước import', 'Import steps')}
        >
          {[1, 2, 3, 4].map((number) => (
            <li
              key={number}
              className="group/step flex items-center gap-2 text-[0.8rem] font-[550] text-[#69677a] aria-[current=step]:font-bold aria-[current=step]:text-brand-primary max-[640px]:text-[0.76rem]"
              aria-current={step === number ? 'step' : undefined}
            >
              <span className="grid h-[1.7rem] w-[1.7rem] shrink-0 place-items-center rounded-full border border-[#c9c5d6] bg-white group-aria-[current=step]/step:border-brand-primary group-aria-[current=step]/step:bg-brand-primary group-aria-[current=step]/step:text-white group-aria-[current=step]/step:shadow-[0_0_0_3px_#6157d81a]">
                {number}
              </span>
              {t(
                ['Thiết lập', 'Kiểm tra', 'Gửi duyệt', 'Hoàn tất'][number - 1],
                ['Setup', 'Review', 'Submit', 'Done'][number - 1],
              )}
            </li>
          ))}
        </ol>
        {step === 1 && (
          <section className={ciStepClass}>
            <label>
              <span>{t('Chế độ nhập', 'Import mode')}</span>
              <select
                value={mode}
                onChange={(event) => setMode(event.target.value as CatalogImportMode)}
              >
                {catalogImportModes.map((item) => (
                  <option key={item.value} value={item.value}>
                    {t(item.vi, item.en)}
                  </option>
                ))}
              </select>
            </label>
            <label>
              <span>{t('Kho', 'Warehouse')}</span>
              <select value={warehouseId} onChange={(event) => setWarehouseId(event.target.value)}>
                <option value="">
                  {t('Chọn kho đang hoạt động', 'Select an active warehouse')}
                </option>
                {activeWarehouses.map((item) => (
                  <option key={item.id} value={item.id}>
                    {item.name} · {item.code}
                  </option>
                ))}
              </select>
            </label>
            <p className={ciNoteClass}>
              {t(
                'File mẫu gồm 3 sheet: dữ liệu nhập, danh mục/kho đang hoạt động và quy tắc kiểm duyệt.',
                'The 3-sheet template includes import data, active categories/warehouses and review rules.',
              )}
            </p>
            <button type="button" className="button button-secondary" onClick={downloadTemplate}>
              <Download size={16} /> {t('Tải mẫu Excel', 'Download Excel template')}
            </button>
            {!activeWarehouses.length && (
              <p className={ciErrorClass} role="alert">
                {t('Chưa có kho đang hoạt động.', 'No active warehouse is available.')}
              </p>
            )}
          </section>
        )}
        {step === 2 && (
          <section className={ciStepClass}>
            <label>
              <span>{t('Chọn file .xlsx', 'Choose .xlsx file')}</span>
              <input type="file" accept=".xlsx" onChange={(event) => void chooseFile(event)} />
            </label>
            {fileName && (
              <p className={ciNoteClass}>
                <FileSpreadsheet size={16} /> {fileName}
              </p>
            )}
            {!!rows.length && (
              <>
                <p className={ciNoteClass} role="status">
                  {t(
                    `${rows.length} dòng · ${errorCount} lỗi · ${warningCount} cảnh báo`,
                    `${rows.length} rows · ${errorCount} errors · ${warningCount} warnings`,
                  )}
                </p>
                <div className={ciTableWrapClass}>
                  <table className={ciTableClass}>
                    <thead>
                      <tr>
                        <th>{t('Dòng', 'Row')}</th>
                        <th>SKU</th>
                        <th>{t('Sản phẩm', 'Product')}</th>
                        <th>{t('Đánh giá', 'Result')}</th>
                        <th>{t('Chi tiết', 'Details')}</th>
                      </tr>
                    </thead>
                    <tbody>
                      {rows.map((row) => (
                        <tr
                          key={`${row.line}-${row.data.sku}`}
                          className={ciRowSeverityClass[row.severity] ?? ''}
                        >
                          <td>{row.line}</td>
                          <td>{row.data.sku}</td>
                          <td>{row.data.name}</td>
                          <td>
                            {t(
                              { valid: 'Xanh', warning: 'Vàng', error: 'Đỏ' }[row.severity],
                              { valid: 'Valid', warning: 'Warning', error: 'Error' }[row.severity],
                            )}
                          </td>
                          <td>{[...row.issues, ...row.warnings].join(' · ') || '—'}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                {(errorCount > 0 || warningCount > 0) && (
                  <button
                    type="button"
                    className="button button-secondary"
                    onClick={downloadIssues}
                  >
                    <Download size={15} />{' '}
                    {t('Xuất dòng lỗi/cảnh báo', 'Export error/warning rows')}
                  </button>
                )}
              </>
            )}
          </section>
        )}
        {step === 3 && (
          <section className={ciStepClass}>
            <p className={ciNoteClass}>
              <ShieldCheck size={18} />
              {t(
                `Sẽ gửi ${rows.length} dòng hợp lệ/cảnh báo vào hàng đợi. Chưa có SKU hay tồn kho nào được ghi cho đến khi người có quyền phê duyệt.`,
                `${rows.length} valid/warning rows will be staged. No SKU or stock changes are made until an authorized reviewer approves.`,
              )}
            </p>
            {warningCount > 0 && (
              <p className={ciWarningClass}>
                {t(
                  `${warningCount} dòng cần người duyệt xem cảnh báo.`,
                  `${warningCount} rows need reviewer attention.`,
                )}
              </p>
            )}
          </section>
        )}
        {step === 4 && batch && (
          <section className={ciStepClass} role="status">
            <h3>{t('Đã gửi vào hàng đợi kiểm duyệt', 'Submitted to the review queue')}</h3>
            <p>
              {batch.fileName} · {batch.totalRows} {t('dòng', 'rows')}
            </p>
            <p className={ciNoteClass}>
              {t(
                'Tồn kho và danh mục chưa thay đổi. Lô chỉ được ghi nhận sau khi được duyệt.',
                'Catalog and stock remain unchanged until the batch is approved.',
              )}
            </p>
          </section>
        )}
        {error && (
          <p className={ciErrorClass} role="alert">
            {error}
          </p>
        )}
        <footer className="flex flex-wrap items-center justify-end gap-[0.6rem] border-t border-[#efedf4] pt-[0.9rem] max-[640px]:[&>button]:flex-[1_1_8rem] max-[640px]:[&>span]:basis-full">
          <button
            type="button"
            className="button button-secondary"
            disabled={busy}
            onClick={onClose}
          >
            {t('Đóng', 'Close')}
          </button>
          {step === 2 && (
            <button
              type="button"
              className="button button-secondary"
              onClick={() => {
                currentRead.current++
                setRows([])
                setError('')
                setFileName('')
                setStep(1)
              }}
            >
              {t('Quay lại', 'Back')}
            </button>
          )}
          {step === 2 && (
            <button
              type="button"
              className="button button-secondary"
              disabled={!rows.length || errorCount > 0}
              onClick={() => setStep(3)}
            >
              {t('Tiếp tục', 'Continue')}
            </button>
          )}
          {step === 1 && (
            <button
              type="button"
              className="button button-primary"
              disabled={!warehouseId || !activeWarehouses.length}
              onClick={() => setStep(2)}
            >
              {t('Chọn file', 'Choose file')}
            </button>
          )}
          {step === 3 && (
            <button
              type="button"
              className="button button-primary"
              disabled={busy}
              onClick={() => void submit()}
            >
              {busy ? t('Đang gửi…', 'Submitting…') : t('Gửi chờ duyệt', 'Submit for review')}
            </button>
          )}
          {step === 2 && !!rows.length && errorCount > 0 && (
            <span className="text-[#a12634]">
              {t('Sửa lỗi đỏ trước khi tiếp tục.', 'Fix red errors before continuing.')}
            </span>
          )}
        </footer>
      </div>
    </Modal>
  )
}
