import { lazy } from 'react'
import type { ModuleManifest } from '../../types/moduleManifest'

const LogisticsPage = lazy(() => import('./LogisticsPage'))

export const manifest: ModuleManifest = {
  id: 'logistics',
  name: 'Logistics',
  routes: [
    {
      path: '/logistics',
      layout: 'operations',
      moduleAccess: 'Logistics',
      element: <LogisticsPage />,
    },
  ],
}
