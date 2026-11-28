import { lazy } from 'react'
import type { ModuleManifest } from '../../types/moduleManifest'

const ReportsPage = lazy(() => import('./ReportsPage'))
const AccountantWorkspace = lazy(() => import('./AccountantWorkspace'))

export const manifest: ModuleManifest = {
  id: 'reports',
  name: 'Reports',
  routes: [
    { path: '/reports', layout: 'operations', element: <ReportsPage /> },
    { path: '/accounting', layout: 'operations', element: <AccountantWorkspace /> },
  ],
}
