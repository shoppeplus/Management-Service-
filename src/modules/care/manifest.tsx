import { lazy } from 'react'
import type { ModuleManifest } from '../../types/moduleManifest'

const CarePage = lazy(() => import('./CarePage'))

export const manifest: ModuleManifest = {
  id: 'care',
  name: 'Customer Care',
  routes: [
    { path: '/care', layout: 'operations', moduleAccess: 'Customer Care', element: <CarePage /> },
  ],
}
