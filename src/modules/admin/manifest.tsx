import { lazy } from 'react'
import type { ModuleManifest } from '../../types/moduleManifest'

const AdminPage = lazy(() => import('./AdminPage'))

export const manifest: ModuleManifest = {
  id: 'admin',
  name: 'Admin',
  routes: [
    { path: '/admin/*', layout: 'operations', moduleAccess: 'Admin', element: <AdminPage /> },
  ],
}
