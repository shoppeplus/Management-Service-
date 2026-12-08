// @vitest-environment jsdom
import { renderPanel } from '../test-utils/integrationTestSetup'
import '@testing-library/jest-dom/vitest'
import { describe, expect, it, vi } from 'vitest'
import { screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'

import { inboxService } from '../services/inboxService'
import { integrationSettingsService } from '../services/integrationSettings'

describe('Integration settings', () => {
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
