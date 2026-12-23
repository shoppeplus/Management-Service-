import { useEffect, useMemo, useState } from 'react'
import { AlertTriangle, Copy, RefreshCw } from 'lucide-react'
import { useI18n } from '../../i18n'
import { inventoryService } from '../../services/inventory'
import type { WarrantyAgingItem, WarrantyAgingSummary, WarrantyLevel } from '../../types/inventory'
import { INV } from '../../components/inventoryShellClasses'

const warrantyTagTone: Record<WarrantyLevel, string> = {
  expired: 'bg-[#fff0ed] text-[#a64437]',
  critical: 'bg-[#fff3e8] text-[#a95f22]',
  warning: 'bg-[#fff8df] text-[#88702a]',
  ok: 'bg-[#edf7f0] text-[#3e805a]',
}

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
      className={`${INV.panel} inv-warranty-panel !px-[22px] !py-5 max-[700px]:!p-4 max-[380px]:!p-[14px]`}
      aria-label={t('Cảnh báo bảo hành', 'Warranty alerts')}
      hidden={hidden}
    >
      <div className="inv-panel-head mb-[18px] flex items-start justify-between gap-5 max-[700px]:flex-col max-[700px]:items-stretch max-[700px]:gap-3">
        <div>
          <h2 className="text-[15px] leading-[1.4] text-[#37394e]">
            {t('Hàng tồn lâu sắp hết bảo hành', 'Stock nearing warranty expiry')}
          </h2>
          <p className="mt-[5px] mb-0 text-[12px] leading-[1.5] text-[#777d91]">
            {t('Ưu tiên lô/cái có hạn bảo hành sớm nhất.', 'Oldest/earliest warranty item first.')}
          </p>
        </div>
        <button
          className="button button-secondary !min-h-[34px] flex-none max-[700px]:self-start"
          type="button"
          disabled={loading}
          onClick={() => void load()}
        >
          <RefreshCw size={15} /> {t('Tải lại', 'Reload')}
        </button>
      </div>
      <div
        className={`${INV.actions} !mb-[14px] !gap-2`}
        aria-label={t('Lọc mức cảnh báo', 'Filter warning level')}
      >
        {(['expired', 'critical', 'warning'] as WarrantyLevel[]).map((value) => (
          <button
            type="button"
            key={value}
            className={`min-h-[32px] rounded-full border px-3 py-[6px] text-[11px] font-semibold transition-[background-color,border-color,color] duration-140 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#8a75c1] max-[380px]:px-[9px] ${
              level === value
                ? 'border-[#8873c4] bg-[#f0edfa] text-[#65539f]'
                : 'border-[#e3e1ec] bg-white text-[#686b7e] hover:border-[#b7a9df] hover:bg-[#f8f6fd] hover:text-[#63519b]'
            }`}
            aria-pressed={level === value}
            onClick={() => setLevel(level === value ? '' : value)}
          >
            {levelName(value)}
          </button>
        ))}
      </div>
      {error && (
        <div className={`${INV.error} !mt-3 !mb-0`} role="alert">
          <AlertTriangle size={17} />
          <span>{error}</span>
        </div>
      )}
      {loading && (
        <p className={`${INV.note} !mt-3 !mb-0`} role="status">
          {t('Đang tải cảnh báo…', 'Loading alerts…')}
        </p>
      )}
      {!loading &&
        !error &&
        visible.map((item) => (
          <article
            className="grid grid-cols-[minmax(0,1fr)_auto_auto] items-center gap-x-5 gap-y-[14px] border-t border-[#eff0f5] py-[14px] max-[700px]:grid-cols-[minmax(0,1fr)_auto] max-[700px]:items-start max-[700px]:gap-x-3 max-[700px]:gap-y-2"
            key={`${item.itemType}-${item.lotId ?? item.serialId}`}
          >
            <div className="min-w-0 max-[700px]:col-span-full">
              <strong className="block truncate text-[12px] leading-[1.45] font-[650] text-[#37394e]">
                {item.name}
              </strong>
              <small className="mt-1 block text-[11px] leading-[1.55] text-[#777d91] [overflow-wrap:anywhere]">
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
            <span
              className={`${INV.tagBase} !px-[9px] !py-[5px] !text-[10px] !font-[650] ${warrantyTagTone[item.level]}`}
            >
              {levelName(item.level)}
            </span>
            <div className={`${INV.actions} max-[700px]:col-span-full`}>
              <button
                type="button"
                className={`${INV.textButton} !inline-flex !min-h-[32px] items-center gap-[6px] !rounded-[6px] !px-2 !py-[5px] !text-[11px] whitespace-nowrap hover:bg-[#f5f2fb] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#8a75c1]`}
                onClick={() => copyItem(item)}
              >
                <Copy size={14} /> {t('Đẩy bán ưu tiên', 'Push priority sale')}
              </button>
            </div>
          </article>
        ))}
      {!loading && !error && !visible.length && (
        <p className={`${INV.note} !mt-3 !mb-0`}>
          {t('Không có lô/cái nào cần cảnh báo.', 'No item requires a warranty alert.')}
        </p>
      )}
    </section>
  )
}
