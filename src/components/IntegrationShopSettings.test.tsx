// @vitest-environment jsdom
import { renderPanel } from '../test-utils/integrationTestSetup'
import '@testing-library/jest-dom/vitest'
import { describe, expect, it, vi } from 'vitest'
import { act, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'

import { inboxService } from '../services/inboxService'
import { integrationSettingsService } from '../services/integrationSettings'

describe('Integration settings', () => {
  it('lists connected TikTok Shops and disconnects only the selected account', async () => {
    const user = userEvent.setup()
    vi.mocked(integrationSettingsService.status).mockResolvedValue({
      canSaveCredentials: true,
      encryptionKeyConfigured: true,
      providers: {
        gemini: { configured: false, source: 'server', model: 'gemini-3.8-flash' },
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

    expect(integrationSettingsService.removeTikTokShopAccount).not.toHaveBeenCalled()
    await user.click(shopSection.getByRole('button', { name: 'Cancel' }))
    await user.click(shopSection.getByRole('button', { name: 'Disconnect Shop One' }))
    await user.click(shopSection.getByRole('button', { name: 'Confirm disconnect' }))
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
    const popup = { location: { href: '' }, closed: false }
    vi.spyOn(window, 'open').mockReturnValue(popup as unknown as Window)
    vi.mocked(integrationSettingsService.authorize).mockResolvedValue({
      authorizationUrl: 'https://services.tiktokshop.com/open/authorize',
      callbackOrigin: 'https://example.org',
    })
    await user.click(authorize)
    expect(authorize).toBeDisabled()
    popup.closed = true
    expect(
      await screen.findByText(/Authorization window closed/i, {}, { timeout: 3000 }),
    ).toBeVisible()
    expect(authorize).toBeEnabled()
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
})
