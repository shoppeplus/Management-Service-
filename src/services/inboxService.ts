import { createApiInboxService } from './apiInboxService'
import { createDemoInboxService } from './demoInboxService'
import type { DemoStorage } from './inboxValidation'
import type { InboxService } from '../types/inbox'

export { assertInboxSnapshot, DEMO_STORAGE_KEY } from './inboxValidation'
export { createApiInboxService } from './apiInboxService'
export { createDemoInboxService } from './demoInboxService'

const configuredMode =
  import.meta.env.MODE === 'test' ||
  import.meta.env.MODE === 'demo' ||
  import.meta.env.VITEST === true
    ? 'demo'
    : import.meta.env.VITE_APP_MODE || 'demo'
export const APP_MODE: 'demo' | 'live' = configuredMode === 'live' ? 'live' : 'demo'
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
const unsupportedMode: InboxService = {
  async listConnections() {
    throw new Error('Ch? ?? ?ng d?ng kh?ng h?p l?.')
  },
  async syncConnection() {
    throw new Error('Ch? ?? ?ng d?ng kh?ng h?p l?.')
  },
  async beginChannelConnection() {
    throw new Error('Ch? ?? ?ng d?ng kh?ng h?p l?.')
  },
  async load() {
    throw new Error('VITE_APP_MODE ph?i l? demo ho?c live.')
  },
  async poll() {
    throw new Error('VITE_APP_MODE ph?i l? demo ho?c live.')
  },
  async updateConversation() {
    throw new Error('Ch? ?? ?ng d?ng kh?ng h?p l?.')
  },
  async createCustomer() {
    throw new Error('Ch? ?? ?ng d?ng kh?ng h?p l?.')
  },
  async updateCustomer() {
    throw new Error('Ch? ?? ?ng d?ng kh?ng h?p l?.')
  },
  async updateCustomerPotential() {
    throw new Error('Ch? ?? ?ng d?ng kh?ng h?p l?.')
  },
  async updateNewCustomerWindowDays() {
    throw new Error('Ch? ?? ?ng d?ng kh?ng h?p l?.')
  },
  async sendMessage() {
    throw new Error('Ch? ?? ?ng d?ng kh?ng h?p l?.')
  },
  async resetConversations() {
    throw new Error('Ch? ?? ?ng d?ng kh?ng h?p l?.')
  },
  async reset() {
    throw new Error('Ch? ?? ?ng d?ng kh?ng h?p l?.')
  },
}
export const inboxService: InboxService = !['demo', 'live'].includes(configuredMode)
  ? unsupportedMode
  : APP_MODE === 'live'
    ? createApiInboxService(
        import.meta.env.VITE_API_BASE_URL ||
          (typeof window === 'undefined' ? '' : window.location.origin + '/api/v1'),
      )
    : createDemoInboxService({ storage })
