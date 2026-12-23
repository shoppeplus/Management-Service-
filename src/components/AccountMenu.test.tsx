// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { cleanup, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { I18nContext } from '../i18n/context'
import { inventoryService } from '../services/inventory'
import type { InventoryAccountSession } from '../services/inventory'
import AccountMenu from './AccountMenu'

vi.mock('../services/inventory', () => ({
  InventoryApiError: class InventoryApiError extends Error {},
  inventoryService: {
    checkSession: vi.fn(),
    logout: vi.fn(),
    changePassword: vi.fn(),
  },
}))

const session: InventoryAccountSession = {
  actor: { userId: 'member-1', tenantId: 'tenant-1', role: 'staff' },
  user: { id: 'member-1', name: 'Anh Nguyen', email: 'anh@example.test', role: 'staff' },
  tenant: { id: 'tenant-1', name: 'SmartSales Store' },
  permissions: [],
}

afterEach(cleanup)

beforeEach(() => {
  vi.mocked(inventoryService.checkSession).mockResolvedValue(session)
})

describe('AccountMenu', () => {
  it('shows an expanded profile card and keeps the account popover accessible', async () => {
    const user = userEvent.setup()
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
          <AccountMenu expanded />
          <button>Outside</button>
        </I18nContext.Provider>
      </MemoryRouter>,
    )

    const trigger = await screen.findByRole('button', { name: 'Account for Anh Nguyen' })
    expect(trigger).toHaveClass('sidebar-profile-card')
    expect(screen.getByText('F2')).toBeInTheDocument()
    expect(screen.getByText('SmartSales Store')).toBeInTheDocument()

    await user.click(trigger)
    expect(screen.getByRole('dialog', { name: 'Account information' })).toBeInTheDocument()
    await user.tab()
    expect(screen.getByRole('button', { name: 'Change password' })).toHaveFocus()
    await user.keyboard('{Escape}')
    expect(screen.queryByRole('dialog')).toBeNull()
    expect(trigger).toHaveFocus()

    await user.click(trigger)
    const outside = screen.getByRole('button', { name: 'Outside' })
    await user.click(outside)
    expect(outside).toHaveFocus()
    expect(screen.queryByRole('dialog')).toBeNull()
  })
})
