import { lazy } from 'react'
import { STANDALONE_DEMO } from '../../lib/featureFlags'
import { LiveOnlyNotice } from '../../components/LiveOnlyNotice'
import type { ModuleManifest } from '../../types/moduleManifest'

const ReportsPage = lazy(() => import('./ReportsPage'))
const AccountantWorkspace = lazy(() => import('./AccountantWorkspace'))

export const manifest: ModuleManifest = {
  id: 'reports',
  name: 'Reports',
  routes: [
    { path: '/reports', layout: 'operations', moduleAccess: 'Reports', element: <ReportsPage /> },
    {
      path: '/accounting',
      layout: 'operations',
      moduleAccess: 'Accounting',
      element: STANDALONE_DEMO ? <LiveOnlyNotice area="accounting" /> : <AccountantWorkspace />,
    },
  ],
}
