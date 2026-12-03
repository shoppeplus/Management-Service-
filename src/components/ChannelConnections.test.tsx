// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest'
import { cleanup, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { I18nContext } from '../i18n/context'
import { inboxService } from '../services/inboxService'
import ChannelConnections from './ChannelConnections'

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
})

describe('Live channel connections', () => {
  it('shows Telegram connect and sync guidance in the live connections modal', async () => {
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

    expect(await screen.findByText('No Telegram bot connected.')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Connect Telegram bot' })).toBeInTheDocument()
    expect(
      screen.getByText(/Enter and test the token in Integration Settings first/i),
    ).toBeInTheDocument()
  })
})
