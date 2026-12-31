import { AlertTriangle, CheckCircle2, PackageX } from 'lucide-react'
import { useI18n } from '../i18n'
import { evaluateLineStock, type OrderStockLevel } from '../lib/orderStockStatus'

const badgeTone: Record<OrderStockLevel, string> = {
  in_stock: 'border-[#c5e8d4] bg-[#eefaf2] text-[#226e45]',
  low_stock: 'border-[#f3ddb0] bg-[#fff9eb] text-[#946208]',
  partial_shortage: 'border-[#f6c9a5] bg-[#fff4ea] text-[#a84909]',
  out_of_stock: 'border-[#f2c6cc] bg-[#fff2f4] text-[#a82b3e]',
}

export function OrderStockBadge({
  available,
  requested,
  reorderPoint = 0,
  reserved,
  onHand,
  compact = false,
}: {
  available: number
  requested: number
  reorderPoint?: number
  reserved?: number
  onHand?: number
  compact?: boolean
}) {
  const { t } = useI18n()
  const status = evaluateLineStock(available, requested, reorderPoint)
  const label = {
    in_stock: t(`Còn hàng · ${status.available}`, `In stock · ${status.available}`),
    low_stock: t(`Sắp hết · Còn ${status.available}`, `Low stock · ${status.available} left`),
    partial_shortage: t(
      `Còn ${status.available} · Thiếu ${status.shortage}`,
      `${status.available} avail · Short ${status.shortage}`,
    ),
    out_of_stock: t(
      `Hết hàng · Thiếu ${status.shortage}`,
      `Out of stock · Short ${status.shortage}`,
    ),
  }[status.level]

  const Icon =
    status.level === 'in_stock'
      ? CheckCircle2
      : status.level === 'out_of_stock'
        ? PackageX
        : AlertTriangle

  if (compact) {
    return (
      <span
        className={`mt-1 inline-flex items-center gap-1 rounded-full border px-2 py-[2px] text-[10.5px] leading-tight font-semibold ${badgeTone[status.level]}`}
      >
        <Icon size={11} aria-hidden="true" />
        {label}
      </span>
    )
  }

  return (
    <div
      className={`mt-1.5 rounded-[8px] border px-2.5 py-2 text-[11.5px] leading-[1.45] ${badgeTone[status.level]}`}
      role={status.shortage > 0 ? 'status' : undefined}
    >
      <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 font-semibold">
        <span className="inline-flex items-center gap-1">
          <Icon size={13} aria-hidden="true" />
          {label}
        </span>
        {onHand !== undefined && reserved !== undefined && reserved > 0 && (
          <span className="text-[11px] font-normal opacity-85">
            {t(
              `(Tổng kho: ${onHand} · Đang giữ: ${reserved})`,
              `(On hand: ${onHand} · Reserved: ${reserved})`,
            )}
          </span>
        )}
      </div>
      {status.level === 'partial_shortage' && (
        <p className="mt-1 text-[11px] font-normal">
          {t(
            `Giữ được ngay ${status.reservable}/${status.requested} sản phẩm; còn thiếu ${status.shortage} sẽ tự động thông báo về người quản kho nhập thêm hàng.`,
            `Can reserve ${status.reservable}/${status.requested} now; the missing ${status.shortage} will automatically notify the warehouse manager to restock.`,
          )}
        </p>
      )}
      {status.level === 'out_of_stock' && (
        <p className="mt-1 text-[11px] font-normal">
          {t(
            `Kho hiện hết hàng (0); thiếu ${status.shortage} sản phẩm — hệ thống sẽ tự động thông báo về người quản kho để nhập hàng.`,
            `Currently out of stock (0); missing ${status.shortage} units — the warehouse manager will be notified automatically to restock.`,
          )}
        </p>
      )}
    </div>
  )
}
