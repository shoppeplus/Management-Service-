import { lazy } from 'react'
import type { ModuleManifest } from '../../types/moduleManifest'

const DashboardPage = lazy(() => import('./DashboardPage'))

export const manifest: ModuleManifest = {
  id: 'dashboard',
  name: 'Dashboard',
  routes: [
    {
      path: '/dashboard',
      layout: 'operations',
      moduleAccess: 'Dashboard',
      element: <DashboardPage />,
    },
  ],
}
