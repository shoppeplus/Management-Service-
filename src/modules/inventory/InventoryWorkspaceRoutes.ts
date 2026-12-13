import { INVENTORY_PAGES, type InventoryPageId } from '../../lib/inventoryNavigation'

export {
  INVENTORY_PAGES,
  canAccessInventoryPage,
  type InventoryPageId,
} from '../../lib/inventoryNavigation'

export const stockLotsPath = '/inventory/stock/lots'

export function getInventoryPage(pathname: string): InventoryPageId | null {
  const path = pathname.replace(/\/+$/, '') || '/inventory'
  if (path === stockLotsPath) return 'stock'
  return INVENTORY_PAGES.find((page) => page.path === path)?.id ?? null
}
