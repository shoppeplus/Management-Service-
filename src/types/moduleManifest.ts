import type { ReactNode } from 'react'

export interface ModuleRouteEntry {
  path: string
  layout: 'operations' | 'standalone'
  moduleAccess?: string
  element: ReactNode
}

export interface ModuleManifest {
  id: string
  name: string
  routes: ModuleRouteEntry[]
}
