import { lazy } from 'react'
import type { ModuleManifest } from '../../types/moduleManifest'

const InventoryPage = lazy(() => import('./InventoryPage'))

export const manifest: ModuleManifest = {
  id: 'inventory',
  name: 'Inventory',
  routes: [
    { path: '/inventory', layout: 'operations', element: <InventoryPage /> },
    { path: '/products', layout: 'operations', element: <InventoryPage catalogOnly /> },
  ],
}
