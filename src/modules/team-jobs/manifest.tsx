import { lazy } from 'react'
import type { ModuleManifest } from '../../types/moduleManifest'

const TeamJobsPage = lazy(() => import('./ui/TeamJobsPage'))

export const manifest: ModuleManifest = {
  id: 'team-jobs',
  name: 'Team & Jobs',
  routes: [
    {
      path: '/team-jobs',
      layout: 'operations',
      moduleAccess: 'Team & Jobs',
      element: <TeamJobsPage />,
    },
  ],
}
