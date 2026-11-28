import { lazy } from 'react'
import type { ModuleManifest } from '../../types/moduleManifest'

const InboxPage = lazy(() => import('./ui/InboxPage'))

export const manifest: ModuleManifest = {
  id: 'inbox',
  name: 'Inbox',
  routes: [{ path: '/inbox', layout: 'standalone', moduleAccess: 'Inbox', element: <InboxPage /> }],
}
