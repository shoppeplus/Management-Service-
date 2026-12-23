// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest'
import { MemoryRouter } from 'react-router-dom'
import { cleanup, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { I18nContext } from '../../i18n/context'
import { ChannelBar } from './ChannelBar'

afterEach(cleanup)

const renderChannelBar = (mode: 'demo' | 'live') =>
  render(
    <I18nContext.Provider
      value={{
        locale: 'en',
        setLocale: vi.fn(),
        t: (_vi, en) => en,
        label: (name) => name,
      }}
    >
      <ChannelBar channel="all" onChannel={vi.fn()} mode={mode} onConnections={vi.fn()} />
    </I18nContext.Provider>,
    { wrapper: MemoryRouter },
  )

describe('ChannelBar', () => {
  it('shows the Ommi-X brand and logo in the inbox header', () => {
    renderChannelBar('demo')

    const brand = screen.getByText('Ommi-X')
    expect(screen.getByRole('button', { name: /^Notifications/ })).toBeInTheDocument()
    expect(brand).toBeInTheDocument()
    expect(brand.closest('.workspace-brand')?.querySelector('img')).toHaveAttribute(
      'src',
      '/ommi-x-mark.png',
    )
  })

  it('shows implemented channels in live mode and hides simulated-only channels', () => {
    renderChannelBar('live')

    expect(screen.getByRole('button', { name: 'Filter TikTok Shop' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Filter Messenger' })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Filter Telegram' })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Filter Shopee' })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Filter Instagram' })).not.toBeInTheDocument()
  })

  it('shows all simulated channels in demo mode', () => {
    renderChannelBar('demo')

    expect(screen.getByRole('button', { name: 'Filter TikTok Shop' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Filter Messenger' })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Filter Telegram' })).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Filter Shopee' })).toBeInTheDocument()
  })
})
