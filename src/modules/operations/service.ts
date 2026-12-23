import { APP_MODE } from '../../services/inboxService'
import { reject } from '../../lib/operationErrors'
import { createApiOperationsService, createApiTeamOperationsSnapshotLoader } from './apiService'
import { createDemoOperationsService, type OperationsStorage } from './demoService'
export { OPERATIONS_STORAGE_KEY, createDemoOperationsService } from './demoService'
export { createApiOperationsService, createApiTeamOperationsSnapshotLoader } from './apiService'
export { OperationsError, operationsErrorMessage } from '../../lib/operationErrors'
let storage: OperationsStorage | undefined
try {
  if (typeof window !== 'undefined' && typeof window.localStorage?.getItem === 'function')
    storage = window.localStorage
} catch {
  storage = {
    getItem: () => reject('Bộ nhớ trình duyệt chưa sẵn sàng.', 'Browser storage is unavailable.'),
    setItem: () => reject('Bộ nhớ trình duyệt chưa sẵn sàng.', 'Browser storage is unavailable.'),
  }
}
const liveApiBaseUrl =
  import.meta.env.VITE_API_BASE_URL ||
  (typeof window === 'undefined' ? '' : `${window.location.origin}/api/v1`)
export const loadTeamOperationsSnapshot = createApiTeamOperationsSnapshotLoader(liveApiBaseUrl)
const live = APP_MODE === 'live' ? createApiOperationsService(liveApiBaseUrl) : null
export const operationsService = live ?? createDemoOperationsService({ storage })
export function loadLiveSnapshot() {
  if (!live) throw new Error('Live API chưa bật.')
  return live.loadSnapshot()
}
