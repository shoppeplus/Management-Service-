// @vitest-environment jsdom
import { renderPanel } from '../test-utils/integrationTestSetup'
import '@testing-library/jest-dom/vitest'
import { describe, expect, it, vi } from 'vitest'
import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'

import { inboxService } from '../services/inboxService'
import { integrationSettingsService } from '../services/integrationSettings'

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
})
