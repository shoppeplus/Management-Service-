import { lazy } from 'react'
import { LEADER_PLANS_ENABLED } from '../../lib/featureFlags'
import type { ModuleManifest } from '../../types/moduleManifest'

const LeaderPlansPage = lazy(() => import('./ui/LeaderPlansPage'))
const AdminLeaderPlanReportPage = lazy(() => import('./ui/AdminLeaderPlanReportPage'))

export const manifest: ModuleManifest = {
  id: 'leader-plans',
  name: 'Leader Plans',
  routes: LEADER_PLANS_ENABLED
    ? [
        {
          path: '/leader-plans',
          layout: 'operations',
          moduleAccess: 'Leader Plans',
          element: <LeaderPlansPage />,
        },
        {
          path: '/admin/leader-plans',
          layout: 'operations',
          moduleAccess: 'Admin',
          element: <AdminLeaderPlanReportPage />,
        },
      ]
    : [],
}
