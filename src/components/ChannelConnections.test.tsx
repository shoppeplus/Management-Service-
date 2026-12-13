// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest'
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { I18nContext } from '../i18n/context'
import { integrationSettingsService } from '../services/integrationSettings'
import { facebookMessengerService } from '../services/facebookMessenger'
import { inboxService } from '../services/inboxService'
import { ChannelIcon } from './shared'
import ChannelConnections from './ChannelConnections'

vi.mock('../services/facebookMessenger', () => ({
  facebookMessengerService: {
    beginOAuth: vi.fn(),
    listPages: vi.fn(),
    syncPage: vi.fn(),
    disconnectPage: vi.fn(),
  },
}))

vi.mock('../services/integrationSettings', () => ({
  integrationSettingsService: {
    authorize: vi.fn(),
  },
}))

vi.mock('../services/inboxService', () => ({
  APP_MODE: 'live',
  inboxService: {
    listConnections: vi.fn(),
    syncConnection: vi.fn(),
    beginChannelConnection: vi.fn(),
  },
}))

afterEach(() => {
  cleanup()
  vi.clearAllMocks()
  vi.unstubAllEnvs()
})

describe('Channel connections', () => {
  it('renders the Messenger brand mark instead of a generic chat icon', () => {
    render(
      <I18nContext.Provider
        value={{
          locale: 'en',
          setLocale: vi.fn(),
          t: (_vi, en) => en,
          label: (name) => name,
        }}
      >
        <ChannelIcon channel="messenger" size={20} />
      </I18nContext.Provider>,
    )

    const icon = screen.getByLabelText('Messenger')
    expect(icon.querySelector('svg')).toHaveAttribute('viewBox', '0 0 24 24')
    expect(icon.querySelectorAll('svg path')).toHaveLength(2)
    expect(icon.querySelector('.messenger-bolt')).not.toBeInTheDocument()
  })

  it('does not offer Telegram when opening the live connections modal', async () => {
    vi.mocked(inboxService.listConnections).mockResolvedValue([])

    render(
      <I18nContext.Provider
        value={{
          locale: 'en',
          setLocale: vi.fn(),
          t: (_vi, en) => en,
          label: (name) => name,
        }}
      >
        <ChannelConnections mode="live" onClose={vi.fn()} onSynced={vi.fn()} onNotify={vi.fn()} />
      </I18nContext.Provider>,
    )

    await screen.findByRole('button', { name: 'Connect Facebook Page' })
    expect(screen.queryByText('Telegram Bot')).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Connect Telegram bot' })).not.toBeInTheDocument()
  })

  it('offers Facebook Page OAuth in live mode', async () => {
    vi.mocked(inboxService.listConnections).mockResolvedValue([])

    render(
      <I18nContext.Provider
        value={{
          locale: 'en',
          setLocale: vi.fn(),
          t: (_vi, en) => en,
          label: (name) => name,
        }}
      >
        <ChannelConnections mode="live" onClose={vi.fn()} onSynced={vi.fn()} onNotify={vi.fn()} />
      </I18nContext.Provider>,
    )

    expect(await screen.findByRole('button', { name: 'Connect Facebook Page' })).toBeInTheDocument()
    expect(facebookMessengerService.listPages).not.toHaveBeenCalled()
  })

  it('starts TikTok Shop OAuth through the integration settings service and ignores untrusted messages', async () => {
    vi.stubEnv('MODE', 'development')
    vi.stubEnv('VITEST', 'false')
    vi.mocked(inboxService.listConnections).mockResolvedValue([])
    vi.mocked(integrationSettingsService.authorize).mockResolvedValue({
      authorizationUrl: 'https://services.tiktokshop.com/open/authorize?state=opaque',
      callbackOrigin: 'https://api.example',
    })
    const fetch = vi
      .spyOn(globalThis, 'fetch')
      .mockResolvedValue(Response.json({ authorizationUrl: 'https://example.com/legacy' }))
    const popupLocation = { href: '' }
    const popup = Object.create(window) as Window
    Object.defineProperty(popup, 'location', { configurable: true, value: popupLocation })
    popup.close = vi.fn()
    vi.spyOn(window, 'open').mockReturnValue(popup)
    const onNotify = vi.fn()

    render(
      <I18nContext.Provider
        value={{
          locale: 'en',
          setLocale: vi.fn(),
          t: (_vi, en) => en,
          label: (name) => name,
        }}
      >
        <ChannelConnections mode="demo" onClose={vi.fn()} onSynced={vi.fn()} onNotify={onNotify} />
      </I18nContext.Provider>,
    )

    fireEvent.click(await screen.findByRole('button', { name: 'Connect with TikTok account' }))

    await waitFor(() => {
      expect(integrationSettingsService.authorize).toHaveBeenCalledWith('tiktokshop', {
        appKey: '',
        appSecret: '',
      })
    })
    expect(fetch).not.toHaveBeenCalled()
    expect(popupLocation.href).toBe('https://services.tiktokshop.com/open/authorize?state=opaque')

    const callback = {
      type: 'SMARTSALES_REAL_TIKTOK_OAUTH_CALLBACK',
      ok: true,
      provider: 'tiktokshop',
      accountName: 'Authorized Shop',
      shopCipher: 'cipher-123',
    }
    window.dispatchEvent(
      new MessageEvent('message', {
        data: callback,
        origin: 'https://attacker.example',
        source: popup,
      }),
    )
    expect(onNotify).not.toHaveBeenCalled()

    window.dispatchEvent(
      new MessageEvent('message', {
        data: callback,
        origin: 'https://api.example',
        source: window,
      }),
    )
    expect(onNotify).not.toHaveBeenCalled()

    window.dispatchEvent(
      new MessageEvent('message', {
        data: callback,
        origin: 'https://api.example',
        source: popup,
      }),
    )
    expect(onNotify).toHaveBeenCalledWith(
      'Authorized real TikTok Shop "Authorized Shop". Select warehouse and click "Connect to POS"!',
    )
  })

  it('shows connected Facebook Pages and can disconnect one', async () => {
    vi.mocked(inboxService.listConnections)
      .mockResolvedValueOnce([
        {
          id: 'fbm-page-1',
          channel: 'messenger',
          accountName: 'SmartSales Page',
          status: 'connected',
          lastSyncedAt: null,
          detail: 'Facebook Page Messenger · Webhook',
        },
      ])
      .mockResolvedValueOnce([])
    vi.mocked(facebookMessengerService.listPages).mockResolvedValue([
      {
        pageId: '123456',
        accountName: 'SmartSales Page',
        webhookSubscribed: true,
        createdAt: '2026-12-01T00:00:00.000Z',
        updatedAt: '2026-12-01T00:00:00.000Z',
      },
    ])
    vi.mocked(facebookMessengerService.disconnectPage).mockResolvedValue([])

    render(
      <I18nContext.Provider
        value={{
          locale: 'en',
          setLocale: vi.fn(),
          t: (_vi, en) => en,
          label: (name) => name,
        }}
      >
        <ChannelConnections mode="live" onClose={vi.fn()} onSynced={vi.fn()} onNotify={vi.fn()} />
      </I18nContext.Provider>,
    )

    expect(await screen.findByText('SmartSales Page')).toBeInTheDocument()
    expect(screen.getByText('Page ID: 123456')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Disconnect' }))

    expect(facebookMessengerService.disconnectPage).toHaveBeenCalledWith('123456')
    await waitFor(() => expect(screen.queryByText('Page ID: 123456')).not.toBeInTheDocument())
  })
})
