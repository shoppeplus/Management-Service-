import { useCallback, useEffect, useState } from 'react'
import { Check, ChevronDown, RefreshCw, ShieldCheck, X } from 'lucide-react'
import { useI18n } from '../../i18n'
import { isAdministrator, useAppAccess } from '../../lib/access'
import { APP_MODE } from '../../services/inboxService'
import { approveImportBatch, getImportBatch, listImportBatches, rejectImportBatch } from './api'
import type { ImportBatch, ImportBatchListItem } from './types'
import {
  ciBatchStatusTone,
  ciErrorClass,
  ciNoteClass,
  ciRowSeverityClass,
  ciTableClass,
  ciTableWrapClass,
} from './classes'

const modeLabel = (
  mode: ImportBatchListItem['importMode'],
  t: (vi: string, en: string) => string,
) =>
  t(
    {
      opening_stock: 'Tồn đầu kỳ',
      update_catalog: 'Cập nhật danh mục',
      reconcile_stock: 'Kiểm kê/cân bằng',
    }[mode],
    {
      opening_stock: 'Opening stock',
      update_catalog: 'Catalog update',
      reconcile_stock: 'Reconcile',
    }[mode],
  )

export function ImportApprovalQueue({
  onChanged,
  onPendingCount,
  onErrorChange,
  hidden = false,
  compact = false,
}: {
  onChanged?: () => void
  onPendingCount?: (count: number | null) => void
  onErrorChange?: (error: string) => void
  hidden?: boolean
  compact?: boolean
}) {
  const { t } = useI18n()
  const access = useAppAccess()
  const canRead =
    isAdministrator(access) ||
    access.permissions.includes('sku.import') ||
    access.permissions.includes('document.create') ||
    (access.permissions.includes('document.approve') &&
      access.permissions.includes('document.post'))
  const canReview =
    access.permissions.includes('inventory.import.review') ||
    (access.permissions.includes('document.approve') &&
      access.permissions.includes('document.post'))
  const [batches, setBatches] = useState<ImportBatchListItem[]>([])
  const [detail, setDetail] = useState<ImportBatch | null>(null)
  const [reason, setReason] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(true)

  const refresh = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      setBatches(await listImportBatches())
    } catch (cause) {
      setError(
        cause instanceof Error
          ? cause.message
          : t('Không tải được hàng đợi.', 'Unable to load the review queue.'),
      )
    } finally {
      setLoading(false)
    }
  }, [t])

  useEffect(() => {
    if (canRead) void refresh()
  }, [canRead, refresh])

  const openBatch = async (id: string) => {
    setError('')
    try {
      setDetail(await getImportBatch(id))
      setReason('')
    } catch (cause) {
      setError(
        cause instanceof Error
          ? cause.message
          : t('Không tải được chi tiết lô.', 'Unable to load batch details.'),
      )
    }
  }

  const review = async (action: 'approve' | 'reject') => {
    if (!detail || busy || (action === 'reject' && reason.trim().length < 5)) return
    setBusy(true)
    setError('')
    try {
      const updated =
        action === 'approve'
          ? await approveImportBatch(detail.id)
          : await rejectImportBatch(detail.id, reason.trim())
      setDetail(updated)
      await refresh()
      onChanged?.()
    } catch (cause) {
      setError(
        cause instanceof Error
          ? cause.message
          : t('Không xử lý được lô nhập.', 'Unable to review this batch.'),
      )
    } finally {
      setBusy(false)
    }
  }

  const pendingCount = batches.filter((batch) => batch.status === 'pending_review').length
  useEffect(() => {
    onPendingCount?.(canRead && loading ? null : pendingCount)
  }, [onPendingCount, pendingCount, canRead, loading])
  useEffect(() => {
    onErrorChange?.(error)
  }, [error, onErrorChange])
  if (!canRead || (compact && !loading && !error && pendingCount === 0)) return null
  return (
    <section
      className="my-4 grid gap-4 rounded-[0.8rem] border border-surface-border bg-white p-4"
      aria-label={t('Hàng đợi kiểm duyệt lô import', 'Import approval queue')}
      hidden={hidden}
    >
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="m-0 flex items-center gap-2 text-[1rem]">
            <ShieldCheck size={18} /> {t('Hàng đợi kiểm duyệt lô import', 'Import approval queue')}
            <span className="inline-grid h-[1.4rem] min-w-[1.4rem] place-items-center rounded-full bg-brand-primary-light px-[0.35rem] text-[0.75rem] text-brand-primary">
              {pendingCount}
            </span>
          </h2>
          <p className="mt-1 block text-ink-muted">
            {t(`${pendingCount} lô đang chờ duyệt`, `${pendingCount} batches awaiting review`)}
          </p>
        </div>
        <button
          type="button"
          className="button button-secondary"
          disabled={loading}
          onClick={() => void refresh()}
        >
          <RefreshCw size={15} /> {t('Tải lại', 'Refresh')}
        </button>
      </header>
      {APP_MODE === 'demo' && (
        <p className={ciNoteClass}>
          {t(
            'Chế độ Demo: duyệt lô chỉ mô phỏng, không ghi thay đổi vào kho.',
            'Demo mode: batch review is simulated and does not change inventory.',
          )}
        </p>
      )}
      {error && (
        <p className={ciErrorClass} role="alert">
          {error}
        </p>
      )}
      {loading ? (
        <p role="status">{t('Đang tải hàng đợi…', 'Loading review queue…')}</p>
      ) : batches.length ? (
        <div className="grid gap-[0.55rem]">
          {batches.map((batch) => (
            <article
              key={batch.id}
              className="overflow-hidden rounded-[0.6rem] border border-surface-border"
            >
              <button
                type="button"
                className="group/batch flex w-full cursor-pointer flex-wrap items-center justify-between gap-3 border-0 bg-[#f7f6fb] p-3 text-left text-inherit aria-[expanded=true]:bg-[#f0eef9]"
                aria-expanded={detail?.id === batch.id}
                onClick={() => {
                  if (detail?.id === batch.id) {
                    setDetail(null)
                    setReason('')
                    return
                  }
                  void openBatch(batch.id)
                }}
              >
                <span className="grid gap-[0.2rem]">
                  <strong>{batch.fileName}</strong>
                  <small className="mt-1 block text-ink-muted">
                    {modeLabel(batch.importMode, t)} · {batch.totalRows} {t('dòng', 'rows')}
                  </small>
                </span>
                <span
                  className={`inline-flex items-center gap-[0.35rem] text-[0.8rem] font-[650] [&_svg]:transition-transform [&_svg]:duration-150 group-aria-[expanded=true]/batch:[&_svg]:rotate-180 ${
                    ciBatchStatusTone[batch.status] ?? ''
                  }`}
                >
                  {t(
                    { pending_review: 'Chờ duyệt', approved: 'Đã duyệt', rejected: 'Từ chối' }[
                      batch.status
                    ],
                    { pending_review: 'Pending', approved: 'Approved', rejected: 'Rejected' }[
                      batch.status
                    ],
                  )}
                  <ChevronDown size={15} />
                </span>
              </button>
              {detail?.id === batch.id && (
                <div className="grid gap-[0.8rem] p-3">
                  <p>{detail.note || t('Không có ghi chú.', 'No note.')}</p>
                  {detail.rejectionReason && (
                    <p className={ciErrorClass}>{detail.rejectionReason}</p>
                  )}
                  <div className={ciTableWrapClass}>
                    <table className={ciTableClass}>
                      <thead>
                        <tr>
                          <th>SKU</th>
                          <th>{t('Sản phẩm', 'Product')}</th>
                          <th>{t('Kiểm tra', 'Review')}</th>
                          {detail.importMode === 'reconcile_stock' && (
                            <>
                              <th>{t('Tồn hiện tại', 'Current')}</th>
                              <th>{t('Tồn Excel', 'Excel target')}</th>
                              <th>{t('Chênh lệch', 'Delta')}</th>
                            </>
                          )}
                        </tr>
                      </thead>
                      <tbody>
                        {detail.rows.map((row) => {
                          const name = row.payload.name
                          return (
                            <tr
                              key={`${row.rowNumber}-${row.sku}`}
                              className={
                                row.severity === 'warning' ? ciRowSeverityClass.warning : ''
                              }
                            >
                              <td>{row.sku}</td>
                              <td>{typeof name === 'string' ? name : '—'}</td>
                              <td>{row.warnings.join(' · ') || t('Hợp lệ', 'Valid')}</td>
                              {row.reconciliation && (
                                <>
                                  <td>{row.reconciliation.currentQuantity}</td>
                                  <td>{row.reconciliation.targetQuantity}</td>
                                  <td>
                                    {row.reconciliation.delta > 0 ? '+' : ''}
                                    {row.reconciliation.delta}
                                  </td>
                                </>
                              )}
                            </tr>
                          )
                        })}
                      </tbody>
                    </table>
                  </div>
                  {canReview && detail.status === 'pending_review' && (
                    <div className="flex w-full items-end gap-3 max-[640px]:grid max-[640px]:grid-cols-1">
                      <label className="grid min-w-0 flex-[1_1_18rem] gap-[0.35rem] text-[0.82rem] max-[640px]:w-full">
                        <span>
                          {t(
                            'Lý do từ chối (ít nhất 5 ký tự)',
                            'Rejection reason (at least 5 characters)',
                          )}
                        </span>
                        <input
                          className="min-h-[2.4rem] rounded-[0.45rem] border border-surface-border px-[0.6rem] py-[0.45rem]"
                          value={reason}
                          onChange={(event) => setReason(event.target.value)}
                        />
                      </label>
                      <div className="flex shrink-0 flex-wrap justify-end gap-[0.6rem] max-[640px]:grid max-[640px]:grid-cols-2 max-[420px]:grid-cols-1">
                        <button
                          type="button"
                          className="button button-secondary"
                          disabled={busy || reason.trim().length < 5}
                          onClick={() => void review('reject')}
                        >
                          <X size={15} /> {t('Từ chối', 'Reject')}
                        </button>
                        <button
                          type="button"
                          className="button button-primary"
                          disabled={busy}
                          onClick={() => void review('approve')}
                        >
                          <Check size={15} />{' '}
                          {busy
                            ? t('Đang xử lý…', 'Processing…')
                            : t('Phê duyệt và ghi sổ', 'Approve and post')}
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              )}
            </article>
          ))}
        </div>
      ) : (
        <p className={ciNoteClass}>{t('Chưa có lô import nào.', 'No import batches yet.')}</p>
      )}
    </section>
  )
}
