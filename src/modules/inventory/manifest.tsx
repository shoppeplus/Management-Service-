import { lazy } from 'react'
import { STANDALONE_DEMO } from '../../lib/featureFlags'
import { LiveOnlyNotice } from '../../components/LiveOnlyNotice'
import type { ModuleManifest } from '../../types/moduleManifest'

const InventoryPage = lazy(() => import('./InventoryPage'))

export const manifest: ModuleManifest = {
  id: 'inventory',
  name: 'Inventory',
  routes: [
    {
      path: '/inventory/*',
      layout: 'operations',
      moduleAccess: 'Inventory',
      element: STANDALONE_DEMO ? <LiveOnlyNotice area="inventory" /> : <InventoryPage />,
    },
  ],
}
