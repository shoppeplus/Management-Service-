import { APP_MODE } from '../../services/inboxService'
import { inventoryService } from '../../services/inventory'
import { integrationSettingsService } from '../../services/integrationSettings'
import { catalogChanged, catalogRequest } from '../../services/catalogApi'
import { demoCatalog } from '../../services/demoCatalogStore'
import type { CategoryInput, ProductInput, OpeningStock } from './types'

export const productsService = {
  async saveCategory(id: string | null, input: CategoryInput) {
    if (APP_MODE === 'demo') demoCatalog().saveCategory(id, input)
    else
      await catalogRequest(
        id ? 'categories/' + encodeURIComponent(id) : 'categories',
        id ? 'PATCH' : 'POST',
        input,
      )
    catalogChanged()
  },
  async saveProduct(id: string | null, input: ProductInput, opening?: OpeningStock) {
    if (APP_MODE === 'demo') demoCatalog().saveProduct(id, input, opening)
    else {
      // The snapshot establishes the tenant/user boundary for the persisted idempotency key.
      await inventoryService.load({ ledgerLimit: 1 })
      if (!id && opening)
        await inventoryService.command('sku.import', {
          warehouseId: opening.warehouseId,
          rows: [{ ...input, cost: opening.cost, quantity: opening.quantity }],
        })
      else
        await inventoryService.command(id ? 'sku.update' : 'sku.create', {
          ...input,
          ...(id ? { id } : {}),
        })
    }
    catalogChanged()
  },
  async stock(id: string) {
    if (APP_MODE === 'demo')
      return id
        ? demoCatalog().stock(id)
        : demoCatalog().warehouses.map((w) => ({
            warehouseId: w.id,
            name: w.name,
            onHand: 0,
            reserved: 0,
            available: 0,
          }))
    const { balances, warehouses } = await inventoryService.load({ ledgerLimit: 1 })
    return warehouses
      .filter(
        (w) =>
          w.active ||
          balances.some((b) => b.warehouseId === w.id && b.skuId === id && b.onHand > 0),
      )
      .map((w) => ({
        warehouseId: w.id,
        name: w.name,
        active: Boolean(w.active),
        ...balances
          .filter((b) => b.warehouseId === w.id && b.skuId === id)
          .reduce(
            (sum, b) => ({
              onHand: sum.onHand + b.onHand,
              reserved: sum.reserved + b.reserved,
              available: sum.available + b.available,
            }),
            { onHand: 0, reserved: 0, available: 0 },
          ),
      }))
  },
  async restock(warehouseId: string, skuId: string, quantity: number) {
    if (APP_MODE === 'demo') return demoCatalog().restock(warehouseId, skuId, quantity)
    const snapshot = await inventoryService.command('purchaseRequest.create', {
      warehouseId,
      sourceReference: 'SKU ' + skuId,
      lines: [{ skuId, requestedQuantity: quantity }],
    })
    return snapshot.result?.number ?? snapshot.result?.id ?? ''
  },
  async shops() {
    return APP_MODE === 'demo'
      ? demoCatalog().shops
      : await integrationSettingsService.listTikTokShopAccounts()
  },
  async setShop(id: string, shopId: string, linked: boolean) {
    if (APP_MODE === 'demo') demoCatalog().setShop(id, shopId, linked)
    else
      await catalogRequest(
        'products/' + encodeURIComponent(id) + '/shops/' + encodeURIComponent(shopId),
        'PUT',
        { linked },
      )
    catalogChanged()
  },
}
export type WarehouseStock = Awaited<ReturnType<typeof productsService.stock>>[number]
