import { Download, RefreshCw } from 'lucide-react'
import { useI18n } from '../../i18n'
import type { CatalogImportMode, ValidatedCatalogRow } from '../../lib/excelCatalogValidator'
import { ciRowSeverityClass, ciTableClass, ciTableWrapClass } from './classes'

const statusBadgeTone: Record<ValidatedCatalogRow['severity'], string> = {
  valid: 'border-[#a7f3d0] bg-[#ecfdf5] text-[#047857]',
  warning: 'border-[#fde68a] bg-[#fffbeb] text-[#b45309]',
  error: 'border-[#fecdd3] bg-[#fff1f2] text-[#be123c]',
}

export function CatalogImportPreview({
  mode,
  rows,
  validCount,
  warningCount,
  errorCount,
  skipErrors,
  onSkipErrorsChange,
  onSwitchToUpdate,
  onDownloadIssues,
}: {
  mode: CatalogImportMode
  rows: ValidatedCatalogRow[]
  validCount: number
  warningCount: number
  errorCount: number
  skipErrors: boolean
  onSkipErrorsChange: (checked: boolean) => void
  onSwitchToUpdate: () => void
  onDownloadIssues: () => void
}) {
  const { t } = useI18n()
  if (!rows.length) return null

  const eligibleCount = validCount + warningCount
  const hasExistingSkuConflict =
    mode === 'opening_stock' &&
    rows.some(
      (row) =>
        row.severity === 'error' &&
        row.issues.some((issue) => /đã tồn tại|already exists/i.test(issue)),
    )

  return (
    <div className="flex flex-col gap-2.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-1.5 text-[12px] font-semibold">
          <span className="rounded-full bg-[#ecfdf5] px-2.5 py-0.5 text-[#047857]">
            {validCount} {t('hợp lệ', 'valid')}
          </span>
          {warningCount > 0 && (
            <span className="rounded-full bg-[#fffbeb] px-2.5 py-0.5 text-[#b45309]">
              {warningCount} {t('cảnh báo', 'warnings')}
            </span>
          )}
          {errorCount > 0 && (
            <span className="rounded-full bg-[#fff1f2] px-2.5 py-0.5 text-[#be123c]">
              {errorCount} {t('lỗi cần sửa', 'errors')}
            </span>
          )}
        </div>
        <div className="flex flex-wrap items-center gap-1.5">
          {hasExistingSkuConflict && (
            <button
              type="button"
              className="inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-lg border border-[#c7d2fe] bg-[#eef2ff] px-2.5 text-[12px] font-semibold text-[#4338ca] hover:bg-[#e0e7ff]"
              onClick={onSwitchToUpdate}
            >
              <RefreshCw size={13} aria-hidden="true" />
              {t('Đổi sang Cập nhật danh mục', 'Switch to Update catalog')}
            </button>
          )}
          {(errorCount > 0 || warningCount > 0) && (
            <button
              type="button"
              className="inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-lg border border-[#dce1eb] bg-white px-2.5 text-[12px] font-semibold text-[#334155] hover:bg-[#f8fafc]"
              onClick={onDownloadIssues}
            >
              <Download size={13} aria-hidden="true" />
              {t('Xuất dòng lỗi', 'Export issues')}
            </button>
          )}
        </div>
      </div>

      {errorCount > 0 && eligibleCount > 0 && (
        <label className="flex cursor-pointer items-center gap-2 rounded-xl border border-[#fde68a] bg-[#fffbeb] px-3 py-2 text-[12.5px] font-medium text-[#92400e]">
          <input
            type="checkbox"
            className="size-4 accent-[#574bc9]"
            checked={skipErrors}
            onChange={(event) => onSkipErrorsChange(event.target.checked)}
          />
          <span>
            {t(
              `Bỏ qua ${errorCount} dòng lỗi đỏ, chỉ gửi ${eligibleCount} dòng hợp lệ`,
              `Skip ${errorCount} error rows and import ${eligibleCount} eligible rows`,
            )}
          </span>
        </label>
      )}

      <div className={ciTableWrapClass}>
        <table className={ciTableClass}>
          <thead>
            <tr>
              <th className="w-14">{t('Dòng', 'Row')}</th>
              <th className="whitespace-nowrap">SKU</th>
              <th>{t('Sản phẩm', 'Product')}</th>
              <th className="whitespace-nowrap">{t('Trạng thái', 'Status')}</th>
              <th>{t('Ghi chú', 'Details')}</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <tr
                key={`${row.line}-${row.data.sku}`}
                className={ciRowSeverityClass[row.severity] ?? ''}
              >
                <td className="tabular-nums">{row.line}</td>
                <td className="font-mono text-[12px] font-semibold whitespace-nowrap text-[#0f172a]">
                  {row.data.sku}
                </td>
                <td className="min-w-[120px]">{row.data.name}</td>
                <td className="whitespace-nowrap">
                  <span
                    className={`inline-flex items-center rounded-full border px-2 py-0.5 text-[11px] font-semibold ${statusBadgeTone[row.severity]}`}
                  >
                    {t(
                      { valid: 'Hợp lệ', warning: 'Cảnh báo', error: 'Lỗi' }[row.severity],
                      { valid: 'Valid', warning: 'Warning', error: 'Error' }[row.severity],
                    )}
                  </span>
                </td>
                <td className="leading-relaxed">
                  {[...row.issues, ...row.warnings].join(' · ') || '—'}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  )
}
