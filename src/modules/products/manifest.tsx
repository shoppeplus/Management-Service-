import { lazy } from 'react'
import type { ModuleManifest } from '../../types/moduleManifest'
const ProductsPage = lazy(() => import('./ui/ProductsPage'))
export const manifest: ModuleManifest = {
  id: 'products',
  name: 'Products',
  routes: [
    {
      path: '/products',
      layout: 'operations',
      moduleAccess: 'Products',
      element: <ProductsPage />,
    },
  ],
}
