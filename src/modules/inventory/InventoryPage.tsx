import { Navigate, useLocation, useSearchParams } from 'react-router-dom'
import { stockLotsPath } from './InventoryWorkspaceRoutes'
import { useInventoryPageController } from './useInventoryPageController'
import { InventoryWorkspace } from './InventoryWorkspace'

export default function InventoryPage() {
  const { pathname } = useLocation()
  const [params] = useSearchParams()
  if (pathname.replace(/\/+$/, '') === stockLotsPath) {
    const invalidId = ['sku', 'warehouse'].some((key) => {
      const value = params.get(key)
      return !value?.trim() || value.length > 200
    })
    if (invalidId || (params.get('location')?.length ?? 0) > 200)
      return <Navigate to="/inventory/stock" replace />
  }
  return <InventoryScreen />
}

function InventoryScreen() {
  const controller = useInventoryPageController()
  return <InventoryWorkspace controller={controller} />
}
