import { useEffect, useState } from 'react'
import { useI18n } from '../../i18n'
import { workspaceService, type WorkspaceData } from '../inventory/service'

export function OrderAvailability({
  inventory,
  productId,
  warehouseId,
}: {
  inventory: WorkspaceData
  productId: string
  warehouseId: string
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
  if (missing) return value ?? '...'
  return inventory.balances
    .filter((b) => b.warehouseId === warehouseId && b.skuId === productId)
    .reduce((sum, b) => sum + b.available, 0)
}
