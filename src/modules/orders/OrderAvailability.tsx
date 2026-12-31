import { useEffect, useState } from 'react'
import { useI18n } from '../../i18n'
import { OrderStockBadge } from '../../components/OrderStockBadge'
import { getWarehouseStockAvailability } from '../../lib/orderStockStatus'
import { workspaceService, type WorkspaceData } from '../inventory/service'

export function OrderAvailability({
  inventory,
  productId,
  warehouseId,
  requestedQuantity = 1,
  fallbackAvailable,
}: {
  inventory: WorkspaceData
  productId: string
  warehouseId: string
  requestedQuantity?: number
  fallbackAvailable?: number
}) {
  const { t } = useI18n()
  const [value, setValue] = useState<number | string | null>(null)
  const missing = Boolean(inventory.workspace && !inventory.skus.some((s) => s.id === productId))
  useEffect(() => {
    if (!missing || !warehouseId) return
    let active = true
    const query = new URLSearchParams({
      view: 'stock',
      sku: productId,
      warehouse: warehouseId,
    }).toString()
    void workspaceService
      .load({ query, scope: inventory })
      .then((data) => {
        if (active) setValue(data.workspace?.available ?? t('Không có dữ liệu', 'Unavailable'))
      })
      .catch(() => {
        if (active) setValue(t('Lỗi tải tồn kho', 'Stock unavailable'))
      })
    return () => {
      active = false
    }
  }, [inventory, missing, productId, warehouseId, t])
  const sku = inventory.skus.find((item) => item.id === productId)
  if (missing) {
    if (typeof value === 'number')
      return (
        <OrderStockBadge
          available={value}
          requested={requestedQuantity}
          reorderPoint={sku?.reorderPoint ?? 0}
        />
      )
    if (typeof value === 'string') return <span>{value}</span>
    if (typeof fallbackAvailable === 'number')
      return (
        <OrderStockBadge
          available={fallbackAvailable}
          requested={requestedQuantity}
          reorderPoint={sku?.reorderPoint ?? 0}
        />
      )
    return <span>...</span>
  }
  const stock = getWarehouseStockAvailability(inventory.balances, warehouseId, productId)
  return (
    <OrderStockBadge
      available={stock.available}
      onHand={stock.onHand}
      reserved={stock.reserved}
      requested={requestedQuantity}
      reorderPoint={sku?.reorderPoint ?? 0}
    />
  )
}
