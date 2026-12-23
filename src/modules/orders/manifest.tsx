import { lazy } from 'react'
import type { ModuleManifest } from '../../types/moduleManifest'

const OrdersPage = lazy(() => import('./OrdersPage'))

export const manifest: ModuleManifest = {
  id: 'orders',
  name: 'Orders',
  routes: [
    { path: '/orders', layout: 'operations', moduleAccess: 'Orders', element: <OrdersPage /> },
  ],
}
