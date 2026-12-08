// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest'
import { afterEach, beforeEach, vi } from 'vitest'
import { cleanup, render } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { I18nContext } from '../i18n/context'
import { AppAccessContext, DEMO_ACCESS } from '../lib/access'
import { integrationSettingsService } from '../services/integrationSettings'
import IntegrationSettingsPanel from '../components/IntegrationSettingsPanel'

vi.mock('../services/inboxService', () => ({
  APP_MODE: 'live',
  inboxService: { listConnections: vi.fn(), syncConnection: vi.fn() },
}))
vi.mock('../services/integrationSettings', () => ({
  integrationSettingsService: {
    status: vi.fn(),
    test: vi.fn(),
    save: vi.fn(),
    remove: vi.fn(),
    authorize: vi.fn(),
    listTikTokShopAccounts: vi.fn(),
    listTikTokShopProducts: vi.fn(),
    setTikTokShopProducts: vi.fn(),
    removeTikTokShopAccount: vi.fn(),
    setTikTokShopCategories: vi.fn(),
  },
}))

export const renderPanel = (access = DEMO_ACCESS) =>
  render(
    <MemoryRouter>
      <I18nContext.Provider
        value={{
          locale: 'en',
          setLocale: vi.fn(),
          t: (_vi, en) => en,
          label: (name) => name,
        }}
      >
        <AppAccessContext.Provider value={access}>
          <IntegrationSettingsPanel />
        </AppAccessContext.Provider>
      </I18nContext.Provider>
    </MemoryRouter>,
  )

afterEach(() => {
  cleanup()
  vi.restoreAllMocks()
})

beforeEach(() => {
  vi.clearAllMocks()
  vi.mocked(integrationSettingsService.listTikTokShopAccounts).mockResolvedValue([])
  vi.mocked(integrationSettingsService.listTikTokShopProducts).mockImplementation(
    async (shopId) => ({
      shopId,
      products: [],
    }),
  )
  vi.mocked(integrationSettingsService.setTikTokShopProducts).mockImplementation(
    async (shopId, productIds) => ({ shopId, productIds }),
  )
  vi.mocked(integrationSettingsService.removeTikTokShopAccount).mockResolvedValue([])
  vi.mocked(integrationSettingsService.setTikTokShopCategories).mockImplementation(
    async (shopId, categories) => ({ shopId, categories }),
  )
})
