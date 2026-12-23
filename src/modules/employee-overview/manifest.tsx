import { lazy } from 'react'
import { STANDALONE_DEMO } from '../../lib/featureFlags'
import { LiveOnlyNotice } from '../../components/LiveOnlyNotice'
import type { ModuleManifest } from '../../types/moduleManifest'

const EmployeeOverviewPage = lazy(() => import('./ui/EmployeeOverviewPage'))
const AdminEmployeeOverviewPage = lazy(() => import('./ui/AdminEmployeeOverviewPage'))
const EmployeeProfilePage = lazy(() => import('./ui/EmployeeProfilePage'))

export const manifest: ModuleManifest = {
  id: 'employee-overview',
  name: 'Employee Overview',
  routes: [
    {
      path: '/admin/employees',
      layout: 'operations',
      moduleAccess: 'Admin',
      element: STANDALONE_DEMO ? (
        <LiveOnlyNotice area="employees" />
      ) : (
        <AdminEmployeeOverviewPage />
      ),
    },
    {
      path: '/admin/employees/:employeeId',
      layout: 'operations',
      moduleAccess: 'Admin',
      element: STANDALONE_DEMO ? <LiveOnlyNotice area="employees" /> : <EmployeeProfilePage />,
    },
    {
      path: '/employee-overview',
      layout: 'operations',
      moduleAccess: 'Team & Jobs',
      element: STANDALONE_DEMO ? <LiveOnlyNotice area="employees" /> : <EmployeeOverviewPage />,
    },
  ],
}
