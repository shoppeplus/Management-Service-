import { useEffect, useMemo, useState } from 'react'
import { AlertTriangle, Copy, RefreshCw } from 'lucide-react'
import { useI18n } from '../../i18n'
import { inventoryService } from '../../services/inventory'
import type { WarrantyAgingItem, WarrantyAgingSummary, WarrantyLevel } from '../../types/inventory'
import './warranty-aging.css'

export function WarrantyAgingPanel({
  hidden = false,
  onSummaryChange,
  onErrorChange,
}: {
  hidden?: boolean
  onSummaryChange?: (summary: WarrantyAgingSummary | null) => void
  onErrorChange?: (error: string) => void
}) {
  const { t } = useI18n()
  const [level, setLevel] = useState<WarrantyLevel | ''>('')
  const [items, setItems] = useState<WarrantyAgingItem[]>([])
  const [summary, setSummary] = useState<WarrantyAgingSummary | null>(null)
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(true)
  const load = async () => {
    setLoading(true)
    setError('')
    try {
      const result = await inventoryService.warrantyAging({ limit: 100 })
      setItems(result.items)
      setSummary(result.summary)
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Warranty aging API error')
      setItems([])
      setSummary(null)
    } finally {
      setLoading(false)
    }
  }
  useEffect(() => {
    void load()
  }, [])
  useEffect(() => {
    onSummaryChange?.(summary)
  }, [onSummaryChange, summary])
  useEffect(() => {
    onErrorChange?.(error)
  }, [error, onErrorChange])
  const visible = useMemo(
    () => (!level ? items : items.filter((item) => item.level === level)),
    [items, level],
  )
  const levelName = (value: WarrantyLevel) =>
    value === 'expired'
      ? t('Đã hết', 'Expired')
      : value === 'critical'
        ? t('Khẩn cấp', 'Critical')
        : value === 'warning'
          ? t('Sắp hết', 'Warning')
          : t('Còn tốt', 'OK')
  const copyItem = async (item: WarrantyAgingItem) => {
    const text = `${item.name} · ${item.warehouseName} · ${item.quantityRemaining} / ${item.totalSkuOnHand} cái · nhập ${new Date(item.receivedAt).toLocaleDateString('vi-VN')} · còn ${item.daysRemaining} ngày`
    try {
      await navigator.clipboard?.writeText(text)
    } catch {
      return
    }
  }
  return (
    <section
      className="inv-panel inv-warranty-panel"
      aria-label={t('Cảnh báo bảo hành', 'Warranty alerts')}
      hidden={hidden}
    >
      <div className="inv-panel-head">
        <div>
          <h2>{t('Hàng tồn lâu sắp hết bảo hành', 'Stock nearing warranty expiry')}</h2>
          <p>
            {t('Ưu tiên lô/cái có hạn bảo hành sớm nhất.', 'Oldest/earliest warranty item first.')}
          </p>
        </div>
        <button
          className="button button-secondary"
          type="button"
          disabled={loading}
          onClick={() => void load()}
        >
          <RefreshCw size={15} /> {t('Tải lại', 'Reload')}
        </button>
      </div>
      <div className="inv-actions" aria-label={t('Lọc mức cảnh báo', 'Filter warning level')}>
        {(['expired', 'critical', 'warning'] as WarrantyLevel[]).map((value) => (
          <button
            type="button"
            key={value}
            className={`inv-chip ${level === value ? 'inv-chip-active' : ''}`}
            aria-pressed={level === value}
            onClick={() => setLevel(level === value ? '' : value)}
          >
            {levelName(value)}
          </button>
        ))}
      </div>
      {error && (
        <div className="inv-error" role="alert">
          <AlertTriangle size={17} />
          <span>{error}</span>
        </div>
      )}
      {loading && (
        <p className="inv-note" role="status">
          {t('Đang tải cảnh báo…', 'Loading alerts…')}
        </p>
      )}
      {!loading &&
        !error &&
        visible.map((item) => (
          <article
            className={`inv-warranty-row inv-warranty-${item.level}`}
            key={`${item.itemType}-${item.lotId ?? item.serialId}`}
          >
            <div>
              <strong>{item.name}</strong>
              <small>
                {item.warehouseName} · {item.quantityRemaining} / {item.totalSkuOnHand}{' '}
                {t('cái', 'units')} · {t('nhập', 'received')}{' '}
                {new Date(item.receivedAt).toLocaleDateString('vi-VN')} ·{' '}
                {t(
                  `còn ${item.daysRemaining} ngày (${Math.round(item.percentRemaining)}%)`,
                  `${item.daysRemaining} days remaining (${Math.round(item.percentRemaining)}%)`,
                )}
                {item.isEstimatedDate ? ` · ${t('ngày ước tính', 'estimated date')}` : ''}
              </small>
            </div>
            <span className={`inv-tag inv-tag-${item.level}`}>{levelName(item.level)}</span>
            <div className="inv-actions">
              <button type="button" className="inv-text-button" onClick={() => copyItem(item)}>
                <Copy size={14} /> {t('Đẩy bán ưu tiên', 'Push priority sale')}
              </button>
            </div>
          </article>
        ))}
      {!loading && !error && !visible.length && (
        <p className="inv-note">
          {t('Không có lô/cái nào cần cảnh báo.', 'No item requires a warranty alert.')}
        </p>
      )}
    </section>
  )
}
