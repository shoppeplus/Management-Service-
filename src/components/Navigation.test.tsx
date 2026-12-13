// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { I18nContext } from '../i18n/context'
import { AppAccessContext, DEMO_ACCESS } from '../lib/access'
import OperationsLayout from '../modules/operations/OperationsLayout'
import { MainSidebar } from './Navigation'

vi.mock('../services/inventory', async (importOriginal) => {
  const original = await importOriginal<typeof import('../services/inventory')>()
  return {
    ...original,
    inventoryService: {
      ...original.inventoryService,
      checkSession: vi.fn().mockResolvedValue({
        actor: { userId: 'owner-1', tenantId: 'tenant-1', role: 'owner' },
        user: { id: 'owner-1', name: 'Owner One', email: 'owner@example.test', role: 'owner' },
        tenant: { id: 'tenant-1', name: 'Example Business' },
        permissions: [],
      }),
    },
  }
})

afterEach(() => {
  cleanup()
})

function renderSidebar(
  onModule = vi.fn(),
  activeModule = 'Inbox',
  access = DEMO_ACCESS,
  adminMode = false,
  initialPath = '/inbox',
  topbarNavigation = false,
) {
  return render(
    <MemoryRouter initialEntries={[initialPath]}>
      <I18nContext.Provider
        value={{
          locale: 'en',
          setLocale: vi.fn(),
          t: (_vi, en) => en,
          label: (name) => name,
        }}
      >
        <AppAccessContext.Provider value={access}>
          <MainSidebar
            onModule={onModule}
            onHelp={vi.fn()}
            mode="demo"
            activeModule={activeModule}
            adminMode={adminMode}
            topbarNavigation={topbarNavigation}
          />
        </AppAccessContext.Provider>
      </I18nContext.Provider>
    </MemoryRouter>,
  )
}

describe('MainSidebar', () => {
  it('shows the Ommi-X brand and logo in the navigation header', () => {
    renderSidebar()

    const brand = screen.getByRole('link', { name: 'Ommi-X' })
    expect(brand).toHaveAttribute('title', 'Ommi-X')
    expect(brand.querySelector('img')).toHaveAttribute('src', '/ommi-x-mark.png')
  })

  it('starts collapsed without an expand or collapse button', () => {
    renderSidebar()
    const navigation = screen.getByRole('navigation', { name: 'Main navigation' })

    expect(navigation).not.toHaveClass('main-sidebar-expanded')
    expect(screen.queryByRole('button', { name: /taskbar/i })).not.toBeInTheDocument()
  })

  it('expands immediately when the pointer enters the sidebar', () => {
    renderSidebar()
    const navigation = screen.getByRole('navigation', { name: 'Main navigation' })

    fireEvent.mouseEnter(navigation)
    expect(navigation).toHaveClass('main-sidebar-expanded')
  })

  it('keeps the menu pinned after leaving and releases it on a narrow viewport', async () => {
    const initialWidth = window.innerWidth
    try {
      window.innerWidth = 1366
      renderSidebar()
      const nav = screen.getByRole('navigation', { name: 'Main navigation' })
      fireEvent.mouseEnter(nav)
      fireEvent.click(within(nav).getByRole('button', { name: 'Pin sidebar' }))
      fireEvent.mouseLeave(nav)
      expect(nav).toHaveAttribute('data-pinned', 'true')
      window.innerWidth = 768
      fireEvent.resize(window)
      await waitFor(() => expect(nav).not.toHaveClass('main-sidebar-expanded'))
      expect(nav).toHaveAttribute('data-pinned', 'false')
    } finally {
      window.innerWidth = initialWidth
    }
  })

  it('collapses after a brief delay when the pointer leaves the sidebar', async () => {
    renderSidebar()
    const navigation = screen.getByRole('navigation', { name: 'Main navigation' })

    fireEvent.mouseEnter(navigation)
    fireEvent.mouseLeave(navigation)

    await waitFor(() => expect(navigation).not.toHaveClass('main-sidebar-expanded'))
  })

  it('does not show a managed-sections flyout while hovering a module link', async () => {
    const user = userEvent.setup()
    renderSidebar()
    const navigation = screen.getByRole('navigation', { name: 'Main navigation' })
    const products = within(navigation).getByRole('link', { name: 'Products' })

    await user.hover(products)

    expect(navigation).toHaveClass('main-sidebar-expanded')
    expect(screen.queryByRole('tooltip')).not.toBeInTheDocument()
  })

  it('keeps the expanded sidebar open while the account popover is active', async () => {
    const user = userEvent.setup()
    renderSidebar()
    const navigation = screen.getByRole('navigation', { name: 'Main navigation' })
    fireEvent.mouseEnter(navigation)
    await user.click(await screen.findByRole('button', { name: 'Account for Owner One' }))
    await user.click(screen.getByRole('button', { name: 'Change password' }))
    fireEvent.mouseLeave(navigation)

    await waitFor(() => expect(navigation).toHaveClass('main-sidebar-expanded'))
    await user.keyboard('{Escape}')
    await waitFor(() => expect(navigation).not.toHaveClass('main-sidebar-expanded'))
  })

  it('shows each authorized workspace in the primary navigation', () => {
    renderSidebar()

    const navigation = within(screen.getByRole('navigation', { name: 'Main navigation' }))
    expect(navigation.getByRole('link', { name: 'Inbox' })).toHaveAttribute('title', 'Inbox')
    expect(navigation.getByRole('link', { name: 'Inbox' })).toHaveAttribute('href', '/inbox')
    expect(navigation.getByRole('link', { name: 'Dashboard' })).toHaveAttribute(
      'href',
      '/dashboard',
    )
    expect(navigation.getByRole('link', { name: 'Products' })).toHaveAttribute('href', '/products')
    expect(navigation.getByRole('link', { name: 'Team & Jobs' })).toHaveAttribute(
      'href',
      '/team-jobs',
    )
    expect(navigation.getByRole('button', { name: 'Inventory' })).toHaveAttribute(
      'aria-expanded',
      'false',
    )
    expect(navigation.queryByRole('link', { name: 'CRM' })).not.toBeInTheDocument()
    expect(navigation.queryByRole('link', { name: 'Customer Care' })).not.toBeInTheDocument()
    expect(navigation.queryByRole('link', { name: 'Orders' })).not.toBeInTheDocument()
    expect(navigation.queryByRole('link', { name: 'Logistics' })).not.toBeInTheDocument()
    expect(navigation.queryByRole('link', { name: 'Reports' })).not.toBeInTheDocument()
    expect(navigation.queryByRole('link', { name: 'Accounting' })).not.toBeInTheDocument()
    expect(navigation.queryByRole('group')).not.toBeInTheDocument()
  })

  it('only shows assigned modules for an admin with management-only defaults', () => {
    renderSidebar(
      vi.fn(),
      'Dashboard',
      {
        role: 'admin',
        permissions: ['operations.read', 'inbox.read', 'accounting.read'],
      },
      false,
      '/dashboard',
    )

    const navigation = within(screen.getByRole('navigation', { name: 'Main navigation' }))
    expect(navigation.getByRole('link', { name: 'Dashboard' })).toBeInTheDocument()
    expect(navigation.getByRole('link', { name: 'Inbox' })).toBeInTheDocument()
    expect(navigation.getByRole('link', { name: 'Admin' })).toHaveAttribute('href', '/admin')
    expect(navigation.queryByRole('link', { name: 'Reports' })).not.toBeInTheDocument()
    expect(navigation.queryByRole('link', { name: 'Orders' })).not.toBeInTheDocument()
    expect(navigation.queryByRole('button', { name: 'Inventory' })).not.toBeInTheDocument()
  })

  it('shows Inventory to an admin with an inventory permission', () => {
    renderSidebar(
      vi.fn(),
      'Inventory',
      { role: 'admin', permissions: ['sku.import'] },
      false,
      '/inventory',
    )

    expect(
      within(screen.getByRole('navigation', { name: 'Main navigation' })).getByRole('button', {
        name: 'Inventory',
      }),
    ).toBeInTheDocument()
  })

  it('reveals the current inventory page on entry and supports keyboard collapse', async () => {
    const user = userEvent.setup()
    renderSidebar(vi.fn(), 'Inventory', DEMO_ACCESS, false, '/inventory/stock')
    const navigation = screen.getByRole('navigation', { name: 'Main navigation' })
    fireEvent.mouseEnter(navigation)
    const inventoryPages = within(navigation).getByRole('button', {
      name: 'Inventory',
    })

    expect(inventoryPages).toHaveClass('active')
    expect(inventoryPages.querySelector('.lucide-warehouse')).toBeInTheDocument()
    expect(inventoryPages.querySelector('.inventory-chevron')).toBeInTheDocument()
    expect(within(navigation).getByRole('link', { name: 'Inventory overview' })).toHaveAttribute(
      'href',
      '/inventory',
    )
    expect(within(navigation).getByRole('button', { name: 'Inventory' })).not.toHaveAttribute(
      'aria-current',
    )
    expect(within(navigation).getByRole('link', { name: 'Stock & Shelves' })).toHaveAttribute(
      'aria-current',
      'page',
    )
    expect(inventoryPages).toHaveAttribute('aria-expanded', 'true')
    inventoryPages.focus()
    await user.keyboard('{Enter}')
    expect(inventoryPages).toHaveAttribute('aria-expanded', 'false')
    expect(
      within(navigation).queryByRole('link', { name: 'Stock & Shelves' }),
    ).not.toBeInTheDocument()
  })

  it('opens inventory from another module and lists destinations allowed by the workspace', async () => {
    const user = userEvent.setup()
    renderSidebar(vi.fn(), 'Inbox', { role: 'admin', permissions: ['count.record'] })
    const navigation = screen.getByRole('navigation', { name: 'Main navigation' })
    fireEvent.mouseEnter(navigation)
    await user.click(within(navigation).getByRole('button', { name: 'Inventory' }))
    expect(within(navigation).getByRole('list', { name: 'Operations' })).toBeInTheDocument()
    expect(
      within(navigation).queryByRole('link', { name: 'Warehouse Settings' }),
    ).not.toBeInTheDocument()
    const stock = within(navigation).getByRole('link', { name: 'Stock & Shelves' })
    await user.click(stock)
    expect(within(navigation).getByRole('link', { name: 'Stock & Shelves' })).toHaveAttribute(
      'aria-current',
      'page',
    )
  })

  it('opens the compact inventory row and lets the user navigate to its overview', async () => {
    const user = userEvent.setup()
    renderSidebar()
    const navigation = within(screen.getByRole('navigation', { name: 'Main navigation' }))
    const toggle = navigation.getByRole('button', { name: 'Inventory' })
    expect(toggle.querySelector('.inventory-chevron')).toBeNull()
    fireEvent.click(toggle)
    expect(toggle).toHaveAttribute('aria-expanded', 'true')
    const overview = navigation.getByRole('link', { name: 'Inventory overview' })
    expect(overview).not.toHaveAttribute('aria-current')
    await user.click(overview)
    expect(navigation.getByRole('link', { name: 'Inventory overview' })).toHaveAttribute(
      'aria-current',
      'page',
    )
  })

  it('shows only task-related administration pages in the admin sidebar', () => {
    renderSidebar(vi.fn(), 'Admin', DEMO_ACCESS, true, '/admin/sales')

    const navigation = within(screen.getByRole('navigation', { name: 'Main navigation' }))
    expect(navigation.getByRole('link', { name: 'Work & staffing' })).toHaveAttribute(
      'href',
      '/admin/work',
    )
    const employeeOverviewLink = navigation.getByRole('link', { name: 'Employee overview' })
    expect(employeeOverviewLink).toHaveAttribute('href', '/admin/employees')
    expect(employeeOverviewLink.querySelector('svg')).toHaveClass('lucide-chart-column')
    expect(navigation.getByRole('link', { name: 'Leader plan reports' })).toHaveAttribute(
      'href',
      '/admin/leader-plans',
    )
    expect(navigation.queryByRole('link', { name: 'Admin overview' })).not.toBeInTheDocument()
    expect(navigation.queryByRole('link', { name: 'Sales reports' })).not.toBeInTheDocument()
    expect(navigation.queryByRole('link', { name: 'Messages & care' })).not.toBeInTheDocument()
    expect(navigation.queryByRole('link', { name: 'Market intelligence' })).not.toBeInTheDocument()
    expect(navigation.queryByRole('link', { name: 'Dashboard' })).not.toBeInTheDocument()
  })

  it('shows Leader Plans only for a manager in the primary navigation', () => {
    renderSidebar(
      vi.fn(),
      'Leader Plans',
      { role: 'manager', permissions: ['jobs.read', 'jobs.assign_team'] },
      false,
      '/leader-plans',
    )

    const navigation = within(screen.getByRole('navigation', { name: 'Main navigation' }))
    expect(navigation.getByRole('link', { name: 'Leader Plans' })).toHaveAttribute(
      'href',
      '/leader-plans',
    )
  })

  it('moves Reports and Admin out of the sidebar when topbar navigation is enabled', () => {
    renderSidebar(vi.fn(), 'Dashboard', DEMO_ACCESS, false, '/dashboard', true)

    const navigation = within(screen.getByRole('navigation', { name: 'Main navigation' }))
    expect(navigation.queryByRole('link', { name: 'Reports' })).not.toBeInTheDocument()
    expect(navigation.queryByRole('link', { name: 'Admin' })).not.toBeInTheDocument()
    expect(navigation.getByRole('link', { name: 'Dashboard' })).toBeInTheDocument()
  })

  it('shows only individually assigned modules to a warehouse role', () => {
    renderSidebar(vi.fn(), 'Inventory', {
      role: 'receiver',
      permissions: ['sku.create', 'document.post'],
    })

    const navigation = within(screen.getByRole('navigation', { name: 'Main navigation' }))
    expect(navigation.queryByRole('link', { name: 'Dashboard' })).not.toBeInTheDocument()
    expect(navigation.queryByRole('link', { name: 'Admin' })).not.toBeInTheDocument()
    expect(navigation.getByRole('link', { name: 'Products' })).toBeInTheDocument()
    expect(navigation.getByRole('button', { name: 'Inventory' })).toBeInTheDocument()
    expect(navigation.queryByRole('link', { name: 'Orders' })).not.toBeInTheDocument()
  })

  it('shows accountants a separate accounting workspace without warehouse navigation', () => {
    renderSidebar(
      vi.fn(),
      'Accounting',
      {
        role: 'accountant',
        permissions: ['purchaseOrder.approve', 'accounting.read'],
      },
      false,
      '/accounting',
    )

    const navigation = within(screen.getByRole('navigation', { name: 'Main navigation' }))
    expect(navigation.queryByRole('link', { name: 'Accounting' })).not.toBeInTheDocument()
    expect(navigation.queryByRole('button', { name: 'Inventory' })).not.toBeInTheDocument()
    expect(navigation.queryByRole('link', { name: 'Reports' })).not.toBeInTheDocument()
    expect(navigation.queryByRole('link', { name: 'Dashboard' })).not.toBeInTheDocument()
  })

  it('redirects an employee away from an unassigned module when opening its URL directly', async () => {
    render(
      <MemoryRouter initialEntries={['/orders']}>
        <I18nContext.Provider
          value={{
            locale: 'en',
            setLocale: vi.fn(),
            t: (_vi, en) => en,
            label: (name) => name,
          }}
        >
          <AppAccessContext.Provider
            value={{ role: 'receiver', permissions: ['sku.create', 'document.post'] }}
          >
            <Routes>
              <Route element={<OperationsLayout />}>
                <Route path="/orders" element={<h1>Orders workspace</h1>} />
                <Route path="/products" element={<h1>Products workspace</h1>} />
              </Route>
            </Routes>
          </AppAccessContext.Provider>
        </I18nContext.Provider>
      </MemoryRouter>,
    )

    expect(await screen.findByRole('heading', { name: 'Products workspace' })).toBeInTheDocument()
    expect(screen.queryByRole('heading', { name: 'Orders workspace' })).not.toBeInTheDocument()
  })

  it('shows authorized Reports and Admin links in the operations topbar', () => {
    render(
      <MemoryRouter initialEntries={['/dashboard']}>
        <I18nContext.Provider
          value={{
            locale: 'en',
            setLocale: vi.fn(),
            t: (_vi, en) => en,
            label: (name) => name,
          }}
        >
          <AppAccessContext.Provider value={DEMO_ACCESS}>
            <Routes>
              <Route element={<OperationsLayout />}>
                <Route path="/dashboard" element={<h1>Dashboard workspace</h1>} />
              </Route>
            </Routes>
          </AppAccessContext.Provider>
        </I18nContext.Provider>
      </MemoryRouter>,
    )

    const quickNavigation = within(screen.getByRole('navigation', { name: 'Quick navigation' }))
    expect(quickNavigation.getByRole('link', { name: 'Reports' })).toHaveAttribute(
      'href',
      '/reports',
    )
    expect(quickNavigation.getByRole('link', { name: 'Administration' })).toHaveAttribute(
      'href',
      '/admin',
    )
  })
})
