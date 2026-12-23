import { lazy } from 'react'
import type { ModuleManifest } from '../../types/moduleManifest'

const CustomersPage = lazy(() => import('./CustomersPage'))

export const manifest: ModuleManifest = {
  id: 'customers',
  name: 'CRM',
  routes: [
    { path: '/customers', layout: 'operations', moduleAccess: 'CRM', element: <CustomersPage /> },
  ],
}
