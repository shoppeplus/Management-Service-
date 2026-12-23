import { lazy } from 'react'
import type { ModuleManifest } from '../../types/moduleManifest'

const MarketIntelligencePage = lazy(() => import('./MarketIntelligencePage'))

export const manifest: ModuleManifest = {
  id: 'market-intelligence',
  name: 'Market Intelligence',
  routes: [
    {
      path: '/market-intelligence',
      layout: 'operations',
      moduleAccess: 'Market Intelligence',
      element: <MarketIntelligencePage />,
    },
  ],
}
