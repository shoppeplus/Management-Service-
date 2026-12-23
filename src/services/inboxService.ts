import { createApiInboxService } from './apiInboxService'
import { createDemoInboxService } from './demoInboxService'
import type { DemoStorage } from './inboxValidation'
import type { InboxService } from '../types/inbox'

export { assertInboxSnapshot, DEMO_STORAGE_KEY } from './inboxValidation'
export { createApiInboxService } from './apiInboxService'
export { createDemoInboxService } from './demoInboxService'

import { resolveAppMode } from '../lib/appMode'
export const APP_MODE = resolveAppMode(import.meta.env)
let storage: DemoStorage | undefined
try {
  if (typeof window !== 'undefined' && typeof window.localStorage?.getItem === 'function')
    storage = window.localStorage
} catch {
  storage = {
    getItem() {
      throw new Error('Browser storage unavailable')
    },
    setItem() {
      throw new Error('Browser storage unavailable')
    },
  }
}
export const inboxService: InboxService =
  APP_MODE === 'live'
    ? createApiInboxService(
        import.meta.env.VITE_API_BASE_URL ||
          (typeof window === 'undefined' ? '' : window.location.origin + '/api/v1'),
      )
    : createDemoInboxService({ storage })
