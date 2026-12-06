// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { act, cleanup, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { I18nContext } from '../i18n/context'
import { AppAccessContext, DEMO_ACCESS } from '../lib/access'
import { inboxService } from '../services/inboxService'
import { integrationSettingsService } from '../modules/settings/service'
import IntegrationSettingsPanel from './IntegrationSettingsPanel'

vi.mock('../services/inboxService', () => ({
  APP_MODE: 'live',
  inboxService: { listConnections: vi.fn(), syncConnection: vi.fn() },
}))
vi.mock('../modules/settings/service', () => ({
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

const renderPanel = (access = DEMO_ACCESS) =>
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

describe('Integration settings', () => {
  it('opens service details from the integration tiles and returns to the catalog', async () => {
    const user = userEvent.setup()
    vi.mocked(integrationSettingsService.status).mockResolvedValue({
      canSaveCredentials: true,
      encryptionKeyConfigured: true,
      providers: {
        gemini: { configured: true, source: 'server', model: 'gemini-3.8-flash' },
        telegram: { configured: true, source: 'workspace' },
        shopee: { configured: false, source: 'server' },
        lazada: { configured: false, source: 'server' },
        tiktok: { configured: false, source: 'server' },
        tiktokshop: { configured: false, source: 'server' },
      },
    })
    vi.mocked(inboxService.listConnections).mockResolvedValue([
      {
        id: 'telegram-a',
        channel: 'telegram',
        accountName: '@StoreBot',
        status: 'connected',
        lastSyncedAt: null,
        detail: 'Manual sync',
      },
    ])

    renderPanel()

    expect(
      await screen.findByRole('button', { name: 'Configure Google Gemini' }),
    ).toBeInTheDocument()
    expect(screen.queryByLabelText('Gemini API key')).not.toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Configure Google Gemini' }))
    expect(await screen.findByLabelText('Gemini API key')).toBeInTheDocument()
    expect(screen.getByText('Configured')).toBeInTheDocument()
    expect(screen.getByText('gemini-3.8-flash')).toBeInTheDocument()
    expect(screen.getByText('GEMINI_API_KEY')).toBeInTheDocument()
    expect(screen.getByText(/never revealed or stored in the browser/i)).toBeInTheDocument()
    expect(screen.getByRole('link', { name: /Open AI analysis/ })).toHaveAttribute(
      'href',
      '/market-intelligence',
    )

    await user.click(screen.getByRole('button', { name: 'All integrations' }))
    await user.click(screen.getByRole('button', { name: 'Configure Message sources' }))
    expect(screen.getAllByText('Connector not implemented').length).toBeGreaterThan(0)
    expect(
      screen.queryByRole('button', { name: 'Connect personal account' }),
    ).not.toBeInTheDocument()
    expect(screen.queryByText(/TikTok Login Kit/)).not.toBeInTheDocument()
    expect(screen.queryByLabelText('Telegram bot token')).not.toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'All integrations' }))
    await user.click(screen.getByRole('button', { name: 'Configure Telegram Bot API' }))
    expect(await screen.findByLabelText('Telegram bot token')).toBeInTheDocument()
    expect(await screen.findByText('@StoreBot')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Sync messages' })).toBeInTheDocument()
  })

  it('tests and saves a Gemini key without leaving it visible in the form', async () => {
    const user = userEvent.setup()
    const status = {
      canSaveCredentials: true,
      encryptionKeyConfigured: true,
      providers: {
        gemini: { configured: true, source: 'workspace' as const, model: 'gemini-3.8-flash' },
        telegram: { configured: false, source: 'server' as const },
        shopee: { configured: false, source: 'server' as const },
        lazada: { configured: false, source: 'server' as const },
        tiktok: { configured: false, source: 'server' as const },
        tiktokshop: { configured: false, source: 'server' as const },
      },
    }
    vi.mocked(integrationSettingsService.status).mockResolvedValue(status)
    vi.mocked(integrationSettingsService.test).mockResolvedValue({
      accountName: 'Google Gemini',
    })
    vi.mocked(integrationSettingsService.save).mockResolvedValue({
      accountName: 'Google Gemini',
      status,
    })
    vi.mocked(inboxService.listConnections).mockResolvedValue([])

    renderPanel()
    await user.click(await screen.findByRole('button', { name: 'Configure Google Gemini' }))
    const keyInput = await screen.findByLabelText('Gemini API key')
    await user.type(keyInput, 'test-gemini-secret-key')
    const testButtons = screen.getAllByRole('button', { name: 'Test connection' })
    await user.click(testButtons[0])

    expect(integrationSettingsService.test).toHaveBeenCalledWith('gemini', {
      apiKey: 'test-gemini-secret-key',
      model: 'gemini-3.8-flash',
    })

    await user.click(screen.getAllByRole('button', { name: 'Save configuration' })[0])
    expect(integrationSettingsService.save).toHaveBeenCalledWith('gemini', {
      apiKey: 'test-gemini-secret-key',
      model: 'gemini-3.8-flash',
    })
    expect(keyInput).toHaveValue('')
  })

  it('updates the saved Gemini model without requiring the hidden API key', async () => {
    const user = userEvent.setup()
    const status = {
      canSaveCredentials: true,
      encryptionKeyConfigured: true,
      providers: {
        gemini: { configured: true, source: 'workspace' as const, model: 'gemini-2.5-flash' },
        telegram: { configured: false, source: 'server' as const },
        shopee: { configured: false, source: 'server' as const },
        lazada: { configured: false, source: 'server' as const },
        tiktok: { configured: false, source: 'server' as const },
        tiktokshop: { configured: false, source: 'server' as const },
      },
    }
    vi.mocked(integrationSettingsService.status).mockResolvedValue(status)
    vi.mocked(integrationSettingsService.save).mockResolvedValue({
      accountName: 'Google Gemini',
      status: {
        ...status,
        providers: {
          ...status.providers,
          gemini: { configured: true, source: 'workspace', model: 'gemini-3.8-flash' },
        },
      },
    })
    vi.mocked(inboxService.listConnections).mockResolvedValue([])

    renderPanel()
    await user.click(await screen.findByRole('button', { name: 'Configure Google Gemini' }))
    await user.clear(await screen.findByLabelText('Gemini model'))
    await user.type(screen.getByLabelText('Gemini model'), 'gemini-3.8-flash')
    await user.click(screen.getAllByRole('button', { name: 'Save configuration' })[0])

    expect(integrationSettingsService.save).toHaveBeenCalledWith('gemini', {
      apiKey: '',
      model: 'gemini-3.8-flash',
    })
  })

  it('tests and saves seller API credentials for a marketplace', async () => {
    const user = userEvent.setup()
    const status = {
      canSaveCredentials: true,
      encryptionKeyConfigured: true,
      providers: {
        gemini: { configured: false, source: 'server' as const, model: 'gemini-3.8-flash' },
        telegram: { configured: false, source: 'server' as const },
        shopee: { configured: true, source: 'workspace' as const, accountName: 'Smart Store' },
        lazada: { configured: false, source: 'server' as const },
        tiktok: { configured: false, source: 'server' as const },
        tiktokshop: { configured: false, source: 'server' as const },
      },
    }
    vi.mocked(integrationSettingsService.status).mockResolvedValue(status)
    vi.mocked(integrationSettingsService.test).mockResolvedValue({ accountName: 'Smart Store' })
    vi.mocked(integrationSettingsService.save).mockResolvedValue({
      accountName: 'Smart Store',
      status,
    })
    vi.mocked(inboxService.listConnections).mockResolvedValue([])

    renderPanel()
    await user.click(await screen.findByRole('button', { name: 'Configure Shopee' }))
    await user.type(await screen.findByLabelText('Shopee Partner ID'), '12345')
    await user.type(screen.getByLabelText('Shopee Partner Key'), 'partner-secret-value')
    await user.type(screen.getByLabelText('Shopee Shop ID'), '67890')
    await user.type(screen.getByLabelText('Shopee access token'), 'shop-access-token-value')

    await user.click(screen.getByRole('button', { name: 'Test Shopee connection' }))
    const credentials = {
      partnerId: '12345',
      partnerKey: 'partner-secret-value',
      shopId: '67890',
      accessToken: 'shop-access-token-value',
      refreshToken: '',
    }
    expect(integrationSettingsService.test).toHaveBeenCalledWith('shopee', credentials)

    await user.click(screen.getByRole('button', { name: 'Save Shopee connection' }))
    expect(integrationSettingsService.save).toHaveBeenCalledWith('shopee', credentials)
  })

  it('shows and saves all Lazada credentials in its dedicated detail tab', async () => {
    const user = userEvent.setup()
    const status = {
      canSaveCredentials: true,
      encryptionKeyConfigured: true,
      providers: {
        gemini: { configured: false, source: 'server' as const, model: 'gemini-3.8-flash' },
        telegram: { configured: false, source: 'server' as const },
        shopee: { configured: false, source: 'server' as const },
        lazada: { configured: false, source: 'server' as const },
        tiktok: { configured: false, source: 'server' as const },
        tiktokshop: { configured: false, source: 'server' as const },
      },
    }
    vi.mocked(integrationSettingsService.status).mockResolvedValue(status)
    vi.mocked(integrationSettingsService.test).mockResolvedValue({ accountName: 'Lazada Store' })
    vi.mocked(integrationSettingsService.save).mockResolvedValue({
      accountName: 'Lazada Store',
      status,
    })
    vi.mocked(inboxService.listConnections).mockResolvedValue([])

    renderPanel()
    await user.click(await screen.findByRole('button', { name: 'Configure Lazada' }))

    await user.type(await screen.findByLabelText('Lazada App Key'), 'app-key')
    await user.type(screen.getByLabelText('Lazada App Secret'), 'app-secret')
    await user.type(screen.getByLabelText('Lazada access token'), 'access-token')
    await user.selectOptions(screen.getByLabelText('Lazada region'), 'sg')

    const credentials = {
      appKey: 'app-key',
      appSecret: 'app-secret',
      accessToken: 'access-token',
      refreshToken: '',
      region: 'sg',
    }
    await user.click(screen.getByRole('button', { name: 'Test Lazada connection' }))
    expect(integrationSettingsService.test).toHaveBeenCalledWith('lazada', credentials)

    await user.click(screen.getByRole('button', { name: 'Save Lazada connection' }))
    expect(integrationSettingsService.save).toHaveBeenCalledWith('lazada', credentials)
  })

  it('lists connected TikTok Shops and disconnects only the selected account', async () => {
    const user = userEvent.setup()
    vi.mocked(integrationSettingsService.status).mockResolvedValue({
      canSaveCredentials: true,
      encryptionKeyConfigured: true,
      providers: {
        gemini: { configured: false, source: 'server', model: 'gemini-3.8-flash' },
        telegram: { configured: false, source: 'server' },
        shopee: { configured: false, source: 'server' },
        lazada: { configured: false, source: 'server' },
        tiktok: { configured: false, source: 'server' },
        tiktokshop: { configured: true, source: 'workspace', accountName: 'Shop One' },
      },
    })
    vi.mocked(inboxService.listConnections).mockResolvedValue([])
    vi.mocked(integrationSettingsService.listTikTokShopAccounts).mockResolvedValue([
      { shopId: 'shop-1', accountName: 'Shop One', connected: true, categories: [] },
      { shopId: 'shop-2', accountName: 'Shop Two', connected: true, categories: [] },
    ])
    vi.mocked(integrationSettingsService.removeTikTokShopAccount).mockResolvedValue([
      { shopId: 'shop-2', accountName: 'Shop Two', connected: true, categories: [] },
    ])

    renderPanel()
    await user.click(await screen.findByRole('button', { name: 'Configure TikTok Shop' }))

    const shopSection = within(
      await screen.findByRole('region', { name: 'Connected TikTok Shop accounts' }),
    )
    expect(shopSection.getByText('Shop One')).toBeInTheDocument()
    expect(shopSection.getByText('Shop Two')).toBeInTheDocument()
    await user.click(shopSection.getByRole('button', { name: 'Disconnect Shop One' }))

    expect(integrationSettingsService.removeTikTokShopAccount).toHaveBeenCalledWith('shop-1')
    expect(shopSection.queryByText('Shop One')).not.toBeInTheDocument()
    expect(shopSection.getByText('Shop Two')).toBeInTheDocument()
    expect(shopSection.queryByRole('button', { name: 'Disconnect' })).not.toBeInTheDocument()
  })

  it('saves category tags for one connected TikTok Shop', async () => {
    const user = userEvent.setup()
    vi.mocked(integrationSettingsService.status).mockResolvedValue({
      canSaveCredentials: true,
      encryptionKeyConfigured: true,
      providers: {
        gemini: { configured: false, source: 'server', model: 'gemini-3.8-flash' },
        telegram: { configured: false, source: 'server' },
        shopee: { configured: false, source: 'server' },
        lazada: { configured: false, source: 'server' },
        tiktok: { configured: false, source: 'server' },
        tiktokshop: { configured: true, source: 'workspace', accountName: 'Shop One' },
      },
    })
    vi.mocked(inboxService.listConnections).mockResolvedValue([])
    vi.mocked(integrationSettingsService.listTikTokShopAccounts).mockResolvedValue([
      { shopId: 'shop-1', accountName: 'Shop One', connected: true, categories: [] },
    ])

    renderPanel()
    await user.click(await screen.findByRole('button', { name: 'Configure TikTok Shop' }))
    const section = within(
      await screen.findByRole('region', { name: 'Connected TikTok Shop accounts' }),
    )
    const categoryCheckbox = section.getByLabelText('Mỹ phẩm')
    let resolveSave: ((result: { shopId: string; categories: string[] }) => void) | undefined
    const savePromise = new Promise<{ shopId: string; categories: string[] }>((resolve) => {
      resolveSave = resolve
    })
    vi.mocked(integrationSettingsService.setTikTokShopCategories).mockReturnValue(savePromise)
    await user.click(categoryCheckbox)
    expect(categoryCheckbox).toBeChecked()

    await act(async () => {
      resolveSave?.({ shopId: 'shop-1', categories: ['Mỹ phẩm'] })
      await savePromise
    })
    expect(integrationSettingsService.setTikTokShopCategories).toHaveBeenCalledWith('shop-1', [
      'Mỹ phẩm',
    ])

    vi.mocked(integrationSettingsService.setTikTokShopCategories).mockRejectedValueOnce(
      new Error('Save failed'),
    )
    await user.click(categoryCheckbox)
    await waitFor(() => expect(categoryCheckbox).toBeChecked())
    expect(await screen.findByText('Save failed')).toBeInTheDocument()
  })

  it('saves explicit product links for a connected Shop', async () => {
    const user = userEvent.setup()
    vi.mocked(integrationSettingsService.status).mockResolvedValue({
      canSaveCredentials: true,
      encryptionKeyConfigured: true,
      providers: {
        gemini: { configured: false, source: 'server', model: 'gemini-3.8-flash' },
        telegram: { configured: false, source: 'server' },
        shopee: { configured: false, source: 'server' },
        lazada: { configured: false, source: 'server' },
        tiktok: { configured: false, source: 'server' },
        tiktokshop: { configured: true, source: 'workspace', accountName: 'Shop One' },
      },
    })
    vi.mocked(inboxService.listConnections).mockResolvedValue([])
    vi.mocked(integrationSettingsService.listTikTokShopAccounts).mockResolvedValue([
      { shopId: 'shop-1', accountName: 'Shop One', connected: true, categories: ['Mỹ phẩm'] },
    ])
    vi.mocked(integrationSettingsService.listTikTokShopProducts).mockResolvedValue({
      shopId: 'shop-1',
      products: [
        {
          id: 'sku-1',
          sku: 'SKU-1',
          name: 'Shop serum',
          category: 'Mỹ phẩm',
          assigned: false,
          eligible: true,
        },
      ],
    })

    renderPanel()
    await user.click(await screen.findByRole('button', { name: 'Configure TikTok Shop' }))
    const shopSection = within(
      await screen.findByRole('region', { name: 'Connected TikTok Shop accounts' }),
    )
    await user.click(await shopSection.findByRole('checkbox', { name: /Shop serum/ }))
    await user.click(shopSection.getByRole('button', { name: 'Save Shop products' }))

    await waitFor(() =>
      expect(integrationSettingsService.setTikTokShopProducts).toHaveBeenCalledWith('shop-1', [
        'sku-1',
      ]),
    )
  })

  it('only enables TikTok Shop authorization when the server OAuth app is ready', async () => {
    const user = userEvent.setup()
    vi.mocked(integrationSettingsService.status).mockResolvedValue({
      canSaveCredentials: true,
      encryptionKeyConfigured: true,
      providers: {
        gemini: { configured: false, source: 'server', model: 'gemini-3.8-flash' },
        telegram: { configured: false, source: 'server' },
        shopee: { configured: false, source: 'server' },
        lazada: { configured: false, source: 'server' },
        tiktok: { configured: false, source: 'server' },
        tiktokshop: { configured: false, source: 'server', oauthReady: true },
      },
    })
    vi.mocked(inboxService.listConnections).mockResolvedValue([])

    renderPanel()
    await user.click(await screen.findByRole('button', { name: 'Configure TikTok Shop' }))

    const authorize = await screen.findByRole('button', {
      name: 'Authorize TikTok Shop with OAuth',
    })
    expect(authorize).toBeEnabled()
    expect(screen.queryByLabelText('TikTok Shop App Secret')).not.toBeInTheDocument()
    expect(screen.queryByLabelText('TikTok Shop access token')).not.toBeInTheDocument()
    expect(screen.getByText(/tokens are encrypted on the server/i)).toBeInTheDocument()
  })

  it('returns a cross-origin TikTok Shop callback to the opener and confirms the connected shop', async () => {
    const user = userEvent.setup()
    const callbackOrigin = 'https://process-barrack-finance.ngrok-free.dev'
    const authorizationUrl = 'https://services.tiktokshop.com/open/authorize?state=opaque'
    const popup = { location: { href: 'about:blank' }, close: vi.fn() } as unknown as Window
    const connectedShop = {
      shopId: 'shop-1',
      accountName: 'Seller Shop',
      connected: true as const,
      categories: [],
    }

    vi.spyOn(window, 'open').mockReturnValue(popup)
    vi.mocked(integrationSettingsService.status).mockResolvedValue({
      canSaveCredentials: true,
      encryptionKeyConfigured: true,
      providers: {
        gemini: { configured: false, source: 'server', model: 'gemini-3.8-flash' },
        telegram: { configured: false, source: 'server' },
        shopee: { configured: false, source: 'server' },
        lazada: { configured: false, source: 'server' },
        tiktok: { configured: false, source: 'server' },
        tiktokshop: { configured: false, source: 'server', oauthReady: true },
      },
    })
    vi.mocked(integrationSettingsService.authorize).mockResolvedValue({
      authorizationUrl,
      callbackOrigin,
    })
    vi.mocked(integrationSettingsService.listTikTokShopAccounts)
      .mockResolvedValueOnce([])
      .mockResolvedValueOnce([connectedShop])
    vi.mocked(inboxService.listConnections).mockResolvedValue([])

    renderPanel()
    await user.click(await screen.findByRole('button', { name: 'Configure TikTok Shop' }))
    await user.click(
      await screen.findByRole('button', { name: 'Authorize TikTok Shop with OAuth' }),
    )
    await waitFor(() => expect(popup.location.href).toBe(authorizationUrl))

    await act(async () => {
      window.dispatchEvent(
        new MessageEvent('message', {
          data: {
            type: 'SMARTSALES_REAL_TIKTOK_OAUTH_CALLBACK',
            provider: 'tiktokshop',
            ok: true,
            accountName: connectedShop.accountName,
          },
          origin: 'https://untrusted.example',
          source: popup,
        }),
      )
    })
    expect(integrationSettingsService.listTikTokShopAccounts).toHaveBeenCalledTimes(1)

    await act(async () => {
      window.dispatchEvent(
        new MessageEvent('message', {
          data: {
            type: 'SMARTSALES_REAL_TIKTOK_OAUTH_CALLBACK',
            provider: 'tiktokshop',
            ok: true,
            accountName: connectedShop.accountName,
          },
          origin: callbackOrigin,
          source: popup,
        }),
      )
    })

    expect(await screen.findByText('Seller Shop connected.')).toBeInTheDocument()
    expect(await screen.findByText('Seller Shop')).toBeInTheDocument()
  })

  it('explains why credentials cannot be saved when server encryption is unavailable', async () => {
    const user = userEvent.setup()
    vi.mocked(integrationSettingsService.status).mockResolvedValue({
      canSaveCredentials: false,
      encryptionKeyConfigured: false,
      providers: {
        gemini: { configured: false, source: 'server', model: 'gemini-3.8-flash' },
        telegram: { configured: false, source: 'server' },
        shopee: { configured: false, source: 'server' },
        lazada: { configured: false, source: 'server' },
        tiktok: { configured: false, source: 'server' },
        tiktokshop: { configured: false, source: 'server' },
      },
    })
    vi.mocked(inboxService.listConnections).mockResolvedValue([])

    renderPanel()
    await user.click(await screen.findByRole('button', { name: 'Configure Shopee' }))
    await user.type(await screen.findByLabelText('Shopee Partner ID'), '12345')
    await user.type(screen.getByLabelText('Shopee Partner Key'), 'partner-secret-value')
    await user.type(screen.getByLabelText('Shopee Shop ID'), '67890')
    await user.type(screen.getByLabelText('Shopee access token'), 'shop-access-token-value')

    expect(screen.getByRole('alert')).toHaveTextContent(
      'INTEGRATION_ENCRYPTION_KEY is not configured',
    )
    expect(screen.getByRole('button', { name: 'Test Shopee connection' })).toBeEnabled()
    expect(screen.getByRole('button', { name: 'Save Shopee connection' })).toBeDisabled()
  })

  it('does not request integration details for non-admin users', async () => {
    renderPanel({ role: 'staff', permissions: ['inbox.read'] })

    expect(
      await screen.findByText('Only owners/admins can view and manage integrations.'),
    ).toBeInTheDocument()
    expect(integrationSettingsService.status).not.toHaveBeenCalled()
    expect(inboxService.listConnections).not.toHaveBeenCalled()
  })

  it('syncs Telegram messages from its connected channel row', async () => {
    const user = userEvent.setup()
    vi.mocked(integrationSettingsService.status).mockResolvedValue({
      canSaveCredentials: true,
      encryptionKeyConfigured: true,
      providers: {
        gemini: { configured: false, source: 'server', model: 'gemini-3.8-flash' },
        telegram: { configured: true, source: 'workspace' },
        shopee: { configured: false, source: 'server' },
        lazada: { configured: false, source: 'server' },
        tiktok: { configured: false, source: 'server' },
        tiktokshop: { configured: false, source: 'server' },
      },
    })
    vi.mocked(inboxService.listConnections).mockResolvedValue([
      {
        id: 'telegram-a',
        channel: 'telegram',
        accountName: '@StoreBot',
        status: 'connected',
        lastSyncedAt: null,
        detail: 'Manual sync',
      },
    ])
    vi.mocked(inboxService.syncConnection).mockRejectedValue(new Error('Telegram sync failed'))

    renderPanel()
    await user.click(await screen.findByRole('button', { name: 'Configure Telegram Bot API' }))

    await user.click(await screen.findByRole('button', { name: 'Sync messages' }))

    expect(inboxService.syncConnection).toHaveBeenCalledWith('telegram-a', expect.any(String))
    expect(await screen.findByRole('alert')).toHaveTextContent('Telegram sync failed')
  })

  it('requires disconnecting saved Telegram credentials before entering a replacement token', async () => {
    const user = userEvent.setup()
    const status = {
      canSaveCredentials: true,
      encryptionKeyConfigured: true,
      providers: {
        gemini: { configured: false, source: 'server' as const, model: 'gemini-3.8-flash' },
        telegram: { configured: true, source: 'workspace' as const },
        shopee: { configured: false, source: 'server' as const },
        lazada: { configured: false, source: 'server' as const },
        tiktok: { configured: false, source: 'server' as const },
        tiktokshop: { configured: false, source: 'server' as const },
      },
    }
    const disconnectedStatus = {
      ...status,
      providers: {
        ...status.providers,
        telegram: { configured: false, source: 'server' as const },
      },
    }
    vi.mocked(integrationSettingsService.status).mockResolvedValue(status)
    vi.mocked(integrationSettingsService.remove).mockResolvedValue(disconnectedStatus)
    vi.mocked(inboxService.listConnections).mockResolvedValue([])

    renderPanel()
    await user.click(await screen.findByRole('button', { name: 'Configure Telegram Bot API' }))

    const tokenInput = await screen.findByLabelText('Telegram bot token')
    expect(tokenInput).toBeDisabled()
    expect(tokenInput).toHaveAttribute('placeholder', 'Token saved · disconnect to replace')

    await user.click(screen.getByRole('button', { name: 'Disconnect' }))
    await waitFor(() => expect(tokenInput).toBeEnabled())
    await user.type(tokenInput, 'replacement-bot-token')

    expect(integrationSettingsService.remove).toHaveBeenCalledWith('telegram')
    expect(tokenInput).toHaveValue('replacement-bot-token')
  })
})
