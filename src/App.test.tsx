// @vitest-environment jsdom
import { describe, expect, it, vi } from 'vitest'
import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import App from './App'
import { appTest } from './test-utils/app-test-setup'

vi.hoisted(() => {
  const createStorage = (): Storage => {
    const values = new Map<string, string>()
    return {
      get length() {
        return values.size
      },
      clear: () => values.clear(),
      getItem: (key) => values.get(key) ?? null,
      key: (index) => [...values.keys()][index] ?? null,
      removeItem: (key) => {
        values.delete(key)
      },
      setItem: (key, value) => {
        values.set(key, String(value))
      },
    }
  }
  for (const name of ['localStorage', 'sessionStorage'] as const) {
    const value = createStorage()
    Object.defineProperty(window, name, { configurable: true, value })
    Object.defineProperty(globalThis, name, { configurable: true, value })
  }
})

describe('Omnichannel Inbox integration', () => {
  it('opens the admin overview and keeps its navigation within the active task scope', async () => {
    const user = userEvent.setup()
    vi.spyOn(appTest.inventoryService, 'checkSession').mockResolvedValue({
      actor: { userId: 'owner-a', tenantId: 'tenant-a', role: 'owner' },
      user: {
        id: 'owner-a',
        name: 'Business Owner',
        email: 'owner@example.com',
        role: 'owner',
      },
      tenant: { id: 'tenant-a', name: 'Công ty A' },
      permissions: ['operations.read', 'inbox.read'],
    })
    render(
      <MemoryRouter initialEntries={['/admin']}>
        <App />
      </MemoryRouter>,
    )

    expect(
      await screen.findByRole('main', { name: 'Admin overview' }, { timeout: 15000 }),
    ).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: /Business administration/ })).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Sales' })).toBeInTheDocument()
    expect(screen.queryByRole('link', { name: 'Create order' })).not.toBeInTheDocument()
    const sidebar = within(screen.getByRole('navigation', { name: 'Main navigation' }))
    expect(sidebar.queryByRole('link', { name: 'Customers' })).not.toBeInTheDocument()
    expect(sidebar.queryByRole('link', { name: 'Dashboard' })).not.toBeInTheDocument()
    expect(sidebar.queryByRole('link', { name: 'Inbox' })).not.toBeInTheDocument()

    expect(sidebar.queryByRole('link', { name: 'Sales reports' })).not.toBeInTheDocument()
    expect(sidebar.queryByRole('link', { name: 'Messages & care' })).not.toBeInTheDocument()
    await user.click(sidebar.getByRole('link', { name: 'Work & staffing' }))
    expect(
      await screen.findByRole('heading', { name: /Staff workload|Tải công việc theo nhân viên/ }),
    ).toBeInTheDocument()
  })

  it('opens account sign-in and registration from the sidebar profile avatar', async () => {
    const { user } = await appTest.openInbox()
    const accountLink = screen.getByRole('link', { name: 'Sign in or create an account' })
    expect(accountLink).toHaveAttribute('href', '/login')
    await user.click(accountLink)
    expect(await screen.findByRole('heading', { name: 'Sign In' })).toBeInTheDocument()
    expect(
      await screen.findByRole('button', { name: 'Create a business account' }),
    ).toBeInTheDocument()
  })

  it('shows the signed-in user profile and granted permissions from the sidebar avatar', async () => {
    vi.spyOn(appTest.inventoryService, 'checkSession').mockResolvedValue({
      actor: { userId: 'user-a', tenantId: 'tenant-a', role: 'receiver' },
      user: {
        id: 'user-a',
        name: 'Mai Anh Nguyen',
        email: 'mai@example.com',
        role: 'receiver',
      },
      tenant: { id: 'tenant-a', name: 'Công ty Ánh Dương' },
      permissions: ['sku.create', 'document.post'],
    })
    const { user } = await appTest.openInbox()
    await user.click(await screen.findByRole('button', { name: 'Account for Mai Anh Nguyen' }))
    const profile = await screen.findByRole('dialog', { name: 'Account information' })
    expect(profile).toHaveTextContent('Mai Anh Nguyen')
    expect(profile).toHaveTextContent('mai@example.com')
    expect(profile).toHaveTextContent('Công ty Ánh Dương')
    await user.click(within(profile).getByText('Assigned permissions (2)'))
    expect(profile).toHaveTextContent('Add products')
    expect(profile).toHaveTextContent('Post stock documents')
  })

  it('lets the signed-in user change their password from the account menu', async () => {
    vi.spyOn(appTest.inventoryService, 'checkSession').mockResolvedValue({
      actor: { userId: 'user-a', tenantId: 'tenant-a', role: 'receiver' },
      user: {
        id: 'user-a',
        name: 'Mai Anh Nguyen',
        email: 'mai@example.com',
        role: 'receiver',
      },
      tenant: { id: 'tenant-a', name: 'Công ty Ánh Dương' },
      permissions: ['sku.create'],
    })
    const changePassword = vi
      .spyOn(appTest.inventoryService, 'changePassword')
      .mockResolvedValue({ changed: true })
    const { user } = await appTest.openInbox()
    await user.click(await screen.findByRole('button', { name: 'Account for Mai Anh Nguyen' }))
    const profile = await screen.findByRole('dialog', { name: 'Account information' })
    await user.click(within(profile).getByRole('button', { name: 'Change password' }))
    await user.type(within(profile).getByLabelText('Current password'), 'old-password-1234')
    await user.type(within(profile).getByLabelText('New password'), 'new-password-5678')
    await user.type(within(profile).getByLabelText('Confirm new password'), 'new-password-5678')
    await user.click(within(profile).getByRole('button', { name: 'Save new password' }))

    expect(changePassword).toHaveBeenCalledWith('old-password-1234', 'new-password-5678')
    expect(await within(profile).findByRole('status')).toHaveTextContent(
      'Password changed. Other signed-in sessions have been revoked.',
    )
  })

  it('opens a quotation for the active customer from the toolbar and restores focus on Escape', async () => {
    vi.spyOn(appTest.quotationCatalogService, 'load').mockResolvedValue(
      appTest.createDemoQuotationCatalog(),
    )
    const { user } = await appTest.openInbox()
    const quoteButton = appTest.workspace().getByRole('button', { name: 'Create PDF quotation' })
    await user.click(quoteButton)
    const dialog = await screen.findByRole('dialog', { name: 'Create product quotation' })
    expect(within(dialog).getByText('A quotation for Mai Anh Nguyen')).toBeInTheDocument()
    await within(dialog).findByRole('button', { name: 'Select Bộ bình gốm Nordic' })
    await user.click(within(dialog).getByRole('button', { name: 'Select Bộ bình gốm Nordic' }))
    await user.click(within(dialog).getByRole('button', { name: 'Continue' }))
    expect(within(dialog).getByRole('textbox', { name: 'Recipient name' })).toHaveValue(
      'Mai Anh Nguyen',
    )
    expect(screen.getAllByRole('dialog')).toHaveLength(1)
    await user.keyboard('{Escape}')
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
    expect(quoteButton).toHaveFocus()
  })

  it('keeps AI Support in the conversation header dropdown and quick order in customer details, restoring focus after closing', async () => {
    vi.spyOn(appTest.inventoryService, 'load').mockResolvedValue(appTest.inventorySnapshot())
    vi.spyOn(appTest.inboxAssistantService, 'getSettings').mockResolvedValue({
      mode: 'auto_reply',
      geminiConfigured: true,
      knowledgeBase: '',
    })
    vi.spyOn(appTest.inboxAssistantService, 'getConversationSettings').mockResolvedValue({
      mode: 'auto_reply',
      enabled: true,
      paused: false,
      geminiConfigured: true,
      context: { channel: 'instagram', shopId: null, sourceUrl: null },
    })
    const suggestReply = vi
      .spyOn(appTest.inboxAssistantService, 'suggestReply')
      .mockResolvedValue('Dạ, sản phẩm đang có sẵn ạ.')
    const { user } = await appTest.openInbox()
    const quickReplies = appTest.workspace().getByRole('button', { name: 'Quick replies' })
    const ai = appTest.workspace().getByRole('button', { name: 'AI Support' })
    const quickOrder = appTest.details().getByRole('button', { name: 'Create order' })
    expect(ai.closest('.header-actions')).not.toBeNull()
    expect(quickReplies.closest('.composer-tools')?.contains(ai)).toBe(false)
    expect(
      appTest.workspace().queryByText('Demo · rule-based sample analysis'),
    ).not.toBeInTheDocument()
    expect(appTest.workspace().queryByText('Find products in messages')).not.toBeInTheDocument()
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(
      appTest.workspace().getByRole('button', { name: 'Create PDF quotation' }),
    ).toBeInTheDocument()

    const reply = appTest.workspace().getByRole('textbox', { name: 'Reply message' })
    await user.type(reply, 'I will check this product')
    await user.click(ai)
    const aiDialog = screen.getByRole('dialog', { name: 'AI Support' })
    expect(aiDialog).toHaveFocus()
    const suggestionButton = within(aiDialog).getByRole('button', { name: 'Suggest a reply' })
    await waitFor(() => expect(suggestionButton).toBeEnabled())
    await user.click(suggestionButton)
    await waitFor(() =>
      expect(reply).toHaveValue('I will check this product\n\nDạ, sản phẩm đang có sẵn ạ.'),
    )
    expect(suggestReply).toHaveBeenCalledOnce()
    expect(appTest.history().queryByText('Dạ, sản phẩm đang có sẵn ạ.')).not.toBeInTheDocument()
    expect(within(aiDialog).getByRole('status')).toHaveTextContent(
      'Added to the reply box. Review it before sending.',
    )

    const settingsToggle = within(aiDialog).getByRole('button', {
      name: /Business AI settings/,
    })
    expect(settingsToggle).toHaveAttribute('aria-expanded', 'false')
    expect(within(aiDialog).queryByRole('combobox')).not.toBeInTheDocument()
    await user.click(settingsToggle)
    expect(settingsToggle).toHaveAttribute('aria-expanded', 'true')
    const mode = within(aiDialog).getByRole('combobox', { name: 'Business-wide AI mode' })
    expect(
      within(mode)
        .getAllByRole('option')
        .map((option) => option.textContent),
    ).toEqual(['Off', 'Auto-reply'])
    expect(within(aiDialog).queryByText(/Copilot/)).not.toBeInTheDocument()
    const knowledgeToggle = within(aiDialog).getByRole('button', {
      name: /Verified knowledge base/,
    })
    expect(knowledgeToggle).toHaveAttribute('aria-expanded', 'false')
    await user.click(knowledgeToggle)
    expect(knowledgeToggle).toHaveAttribute('aria-expanded', 'true')
    expect(
      within(aiDialog).getByRole('textbox', { name: 'Verified knowledge base' }),
    ).toBeInTheDocument()
    await user.keyboard('{Escape}')
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(ai).toHaveFocus()

    await user.click(quickOrder)
    const salesDialog = within(screen.getByRole('dialog', { name: 'Quick order' }))
    await user.click(await salesDialog.findByRole('button', { name: 'Create order manually' }))
    await screen.findByRole('dialog', { name: 'Create order' })
    expect(screen.getAllByRole('dialog')).toHaveLength(1)
    await user.keyboard('{Escape}')
    expect(screen.getByRole('dialog', { name: 'Quick order' })).toHaveFocus()
    await user.keyboard('{Escape}')
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(quickOrder).toHaveFocus()
  })

  it('toggles quick tags and inserts a quick reply from the slash menu', async () => {
    const { user } = await appTest.openInbox()
    const tag = appTest.workspace().getByRole('button', { name: 'Ngắt chuỗi' })
    const wasActive = tag.getAttribute('aria-pressed') === 'true'
    await user.click(tag)
    await waitFor(() =>
      expect(appTest.workspace().getByRole('button', { name: 'Ngắt chuỗi' })).toHaveAttribute(
        'aria-pressed',
        String(!wasActive),
      ),
    )

    const reply = appTest.workspace().getByRole('textbox', { name: 'Reply message' })
    await user.clear(reply)
    await user.type(reply, '/welcome')
    await user.click(await screen.findByRole('option', { name: /Welcome a customer/ }))
    expect(reply).toHaveValue('Hello! I’m Linh from SmartSales. How can I help you today?')
  })

  it('opens integration settings from the message sources dialog for admins', async () => {
    const { user } = await appTest.openInbox()
    await user.click(screen.getByRole('button', { name: 'Manage message sources' }))
    const connections = within(
      await screen.findByRole('dialog', { name: 'Message sources & connections' }),
    )

    await user.click(connections.getByRole('button', { name: 'Open integration settings' }))
    expect(await screen.findByRole('dialog', { name: 'Workspace settings' })).toBeInTheDocument()
  })

  it('matches customer message keywords without offering restock requests and creates a linked draft order', async () => {
    const inventory = appTest.inventorySnapshot([
      {
        id: 'sku-cup',
        sku: 'CUP-001',
        name: 'Cốc gốm màu kem',
        price: 250000,
        stock: 0,
      },
      {
        id: 'sku-candle',
        sku: 'CANDLE-001',
        name: 'Nến thơm Santal',
        price: 180000,
        stock: 5,
      },
    ])
    vi.spyOn(appTest.inventoryService, 'load').mockResolvedValue(inventory)
    vi.spyOn(appTest.inventoryService, 'command').mockImplementation(async (_action, input) => {
      const id = 'sales-conversation-1'
      const lines = input.lines as { skuId: string; quantity: number }[]
      const created = {
        id,
        number: 'SO-20261117-001',
        warehouseId: 'warehouse-a',
        customerReference: String(input.customerReference),
        reference: String(input.reference),
        note: String(input.note),
        status: 'draft' as const,
        fulfillmentDocumentId: null,
        createdAt: '2026-11-17T09:00:00Z',
        lines: lines.map((line, index) => {
          const sku = inventory.skus.find((item) => item.id === line.skuId)!
          return {
            id: `sales-line-${index}`,
            skuId: sku.id,
            sku: sku.sku,
            name: sku.name,
            quantity: line.quantity,
            unitPrice: sku.price ?? 0,
            locationId: 'location-a',
            reservationId: null,
            returnedQuantity: 0,
            returnableQuantity: line.quantity,
          }
        }),
      }
      return {
        ...inventory,
        salesOrders: [created],
        result: { id, number: created.number },
      }
    })
    const { user } = await appTest.openInbox()
    await user.click(screen.getByRole('button', { name: 'Manage message sources' }))
    const connections = within(
      await screen.findByRole('dialog', { name: 'Message sources & connections' }),
    )
    expect(await connections.findByRole('heading', { name: 'Marketplaces' })).toBeInTheDocument()
    await user.click(connections.getAllByRole('button', { name: 'Import samples' })[0])
    await waitFor(async () => {
      expect(
        (await appTest.inboxService.load()).conversations.some(
          (item) => item.id === 'conv-demo-shopee',
        ),
      ).toBe(true)
    })
    await user.keyboard('{Escape}')
    const list = appTest.conversations()
    await user.click(
      list.getByRole('button', { name: /^Trần Minh Quân, Đặt cốc gốm và nến thơm qua Shopee/ }),
    )
    await waitFor(() =>
      expect(
        appTest.workspace().getByRole('heading', { name: 'Trần Minh Quân' }),
      ).toBeInTheDocument(),
    )
    await user.click(appTest.details().getByRole('button', { name: 'Create order' }))
    const sales = within(screen.getByRole('dialog', { name: 'Quick order' }))
    await user.click(await sales.findByRole('button', { name: 'Find products in messages' }))
    expect(await sales.findByText('Cốc gốm màu kem')).toBeInTheDocument()
    expect(sales.getByText('Nến thơm Santal')).toBeInTheDocument()
    expect(sales.queryByRole('button', { name: 'Request missing stock' })).not.toBeInTheDocument()
    const updatedSales = within(screen.getByRole('dialog', { name: 'Quick order' }))
    await user.click(updatedSales.getByRole('button', { name: 'Fill order from suggestions' }))
    const orderDialog = within(await screen.findByRole('dialog', { name: 'Create order' }))
    expect(screen.getAllByRole('dialog')).toHaveLength(1)
    expect(orderDialog.getAllByRole('spinbutton', { name: /Line quantity/ })[0]).toHaveValue(2)
    expect(orderDialog.getByRole('textbox', { name: 'Note' })).toHaveValue(
      'Phone: 0912345678\nShipping address: 12 Cầu Giấy, Hà Nội',
    )
    expect(orderDialog.getByRole('textbox', { name: 'External order reference' })).toHaveValue(
      'conversation:conv-demo-shopee',
    )
    await user.click(orderDialog.getByRole('button', { name: 'Save draft order' }))
    await waitFor(() =>
      expect(screen.queryByRole('dialog', { name: 'Create order' })).not.toBeInTheDocument(),
    )
    expect(appTest.inventoryService.command).toHaveBeenCalledWith(
      'salesOrder.create',
      expect.objectContaining({
        warehouseId: 'warehouse-a',
        customerReference: expect.stringContaining('CUS-002'),
        reference: 'conversation:conv-demo-shopee',
        lines: [
          { skuId: 'sku-cup', quantity: 2, customerWarrantyMonths: null },
          { skuId: 'sku-candle', quantity: 1, customerWarrantyMonths: null },
        ],
      }),
    )
    expect(await screen.findByRole('link', { name: /SO-20261117-001/ })).toHaveAttribute(
      'href',
      '/orders',
    )
  })
})
