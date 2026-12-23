// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import InventoryPage from './InventoryPage'
import {
  InventoryApiError,
  cleanupInventoryPage,
  inventoryService,
  render,
  renderAuth,
  renderProtected,
  resetInventoryMocks,
  screen,
  snapshot,
  userEvent,
  waitFor,
  within,
} from '../../test-utils/InventoryPage.testing'

vi.mock('./service', async (importOriginal) => {
  const original = await importOriginal<typeof import('./service')>()
  return {
    ...original,
    workspaceService: { load: vi.fn(), command: vi.fn() },
    inventoryService: {
      checkSession: vi.fn(),
      login: vi.fn(),
      register: vi.fn(),
      logout: vi.fn(),
      warrantyAging: vi.fn(),
    },
  }
})

beforeEach(resetInventoryMocks)
afterEach(cleanupInventoryPage)

describe('Inventory workspace', () => {
  it('loads missing SKUs for a new document only when the dialog opens', async () => {
    const user = userEvent.setup()
    const data = snapshot()
    const view = { ...data, skus: [], workspace: { view: 'documents' } }
    const catalog = (page: number) => ({
      ...data,
      skus: [{ ...data.skus[0], id: 'item-' + page, sku: 'SKU-' + page }],
      workspace: { view: 'catalog', page, pages: 2, total: 2 },
    })
    vi.mocked(inventoryService.load)
      .mockResolvedValueOnce(view)
      .mockResolvedValueOnce(catalog(1))
      .mockResolvedValueOnce(catalog(2))
    renderProtected('/inventory/documents', <InventoryPage />)
    const trigger = await screen.findByRole('button', { name: 'Tạo phiếu kho' })
    expect(inventoryService.load).toHaveBeenCalledTimes(1)
    await user.click(trigger)
    const picker = await screen.findByLabelText('SKU 1')
    await user.selectOptions(picker, 'item-2')
    expect(picker).toHaveValue('item-2')
    expect(inventoryService.load).toHaveBeenLastCalledWith({
      query: 'view=catalog&page=2',
      scope: view,
    })
  })

  it('queries all stock pages and resets pagination on category changes', async () => {
    const user = userEvent.setup()
    vi.mocked(inventoryService.load).mockImplementation(async (input) => {
      const query = new URLSearchParams(input && 'query' in input ? input.query : '')
      return {
        ...snapshot(),
        workspace: {
          view: 'stock',
          page: Number(query.get('page')),
          pages: 2,
          total: 101,
          categories: ['Điện', 'Đèn'],
        },
      }
    })
    renderProtected('/inventory/stock', <InventoryPage />)
    await user.click(await screen.findByRole('button', { name: 'Trang sau' }))
    await waitFor(() =>
      expect(inventoryService.load).toHaveBeenCalledWith({ query: 'view=stock&page=2' }),
    )
    await user.selectOptions(screen.getByLabelText('Nhóm hàng'), 'Đèn')
    await waitFor(() =>
      expect(inventoryService.load).toHaveBeenCalledWith({
        query: new URLSearchParams({ view: 'stock', category: 'Đèn', page: '1' }).toString(),
      }),
    )
  })

  it('signs in with an employee account and reports invalid credentials without losing the email', async () => {
    vi.mocked(inventoryService.login)
      .mockRejectedValueOnce(
        new InventoryApiError(401, 'INVALID_CREDENTIALS', 'Thông tin không đúng'),
      )
      .mockResolvedValueOnce(undefined)
    const user = userEvent.setup()
    renderAuth('/login', '/products')
    const email = await screen.findByLabelText('Email')
    const password = screen.getByLabelText('Mật khẩu')
    await user.type(email, 'staff@example.com')
    await user.type(password, 'short')
    await user.click(screen.getByRole('button', { name: 'Đăng nhập' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('10 đến 128')
    expect(inventoryService.login).not.toHaveBeenCalled()
    await user.clear(password)
    await user.type(password, 'correct-horse-battery')
    await user.click(screen.getByRole('button', { name: 'Hiện mật khẩu' }))
    expect(password).toHaveAttribute('type', 'text')
    await user.keyboard('{Enter}')
    expect(inventoryService.login).not.toHaveBeenCalled()
    await user.click(screen.getByRole('button', { name: 'Đăng nhập' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('Email hoặc mật khẩu không đúng')
    expect(email).toHaveValue('staff@example.com')
    expect(password).toHaveAttribute('type', 'password')
    await user.click(screen.getByRole('button', { name: 'Đăng nhập' }))
    expect(await screen.findByRole('heading', { name: 'Products opened' })).toBeInTheDocument()
    expect(inventoryService.login).toHaveBeenLastCalledWith(
      'staff@example.com',
      'correct-horse-battery',
    )
  })

  it('registers a business owner account without an administrator token', async () => {
    vi.mocked(inventoryService.register).mockResolvedValue(undefined)
    const user = userEvent.setup()
    renderAuth()
    await screen.findByLabelText('Email')
    await user.click(screen.getByRole('button', { name: 'Tạo tài khoản doanh nghiệp' }))
    await screen.findByLabelText('Tên doanh nghiệp')
    await user.type(screen.getByLabelText('Tên doanh nghiệp'), 'Cửa hàng Demo')
    await user.type(screen.getByLabelText('Họ tên chủ tài khoản'), 'Chủ cửa hàng')
    await user.type(screen.getByLabelText('Email'), 'owner@example.com')
    await user.type(screen.getByLabelText('Mật khẩu'), 'secure-password-123')
    await user.click(screen.getByRole('button', { name: 'Tạo tài khoản doanh nghiệp' }))
    expect(await screen.findByRole('heading', { name: 'Inventory opened' })).toBeInTheDocument()
    expect(inventoryService.register).toHaveBeenCalledWith({
      companyName: 'Cửa hàng Demo',
      name: 'Chủ cửa hàng',
      email: 'owner@example.com',
      password: 'secure-password-123',
    })
  })

  it('restores a cookie session from the sign-in route and opens inventory without another login', async () => {
    vi.mocked(inventoryService.checkSession).mockResolvedValue({
      actor: { userId: 'user-a', tenantId: 'tenant-a', role: 'owner' },
      user: { id: 'user-a', name: 'Owner', email: 'owner@example.com', role: 'owner' },
      tenant: { id: 'tenant-a', name: 'Công ty A' },
      permissions: ['account.users.manage'],
    })
    renderAuth()
    expect(await screen.findByRole('heading', { name: 'Inventory opened' })).toBeInTheDocument()
    expect(inventoryService.login).not.toHaveBeenCalled()
  })

  it('keeps an account sign-in retry when the session check fails to connect', async () => {
    vi.mocked(inventoryService.checkSession)
      .mockRejectedValueOnce(
        new InventoryApiError(0, 'CONNECTION_ERROR', 'Không kết nối được máy chủ kho'),
      )
      .mockResolvedValueOnce({
        actor: { userId: 'user-a', tenantId: 'tenant-a', role: 'owner' },
        user: { id: 'user-a', name: 'Owner', email: 'owner@example.com', role: 'owner' },
        tenant: { id: 'tenant-a', name: 'Công ty A' },
        permissions: ['account.users.manage'],
      })
    const user = userEvent.setup()
    renderAuth()
    expect(await screen.findByRole('alert')).toHaveTextContent('Không kết nối được')
    await user.click(screen.getByRole('button', { name: 'Thử kết nối lại' }))
    expect(await screen.findByRole('heading', { name: 'Inventory opened' })).toBeInTheDocument()
    expect(inventoryService.login).not.toHaveBeenCalled()
  })

  it.each(['/inventory'])(
    'redirects unauthenticated visits to %s to the separate sign-in page',
    async (path) => {
      vi.mocked(inventoryService.load)
        .mockRejectedValueOnce(new InventoryApiError(401, 'UNAUTHENTICATED', 'Cần đăng nhập'))
        .mockRejectedValueOnce(new InventoryApiError(401, 'UNAUTHENTICATED', 'Cần đăng nhập'))
      renderProtected(path, <InventoryPage />)
      expect(await screen.findByRole('heading', { name: 'Đăng Nhập' })).toBeInTheDocument()
      expect(screen.queryByRole('heading', { name: 'Sản phẩm' })).not.toBeInTheDocument()
      expect(screen.queryByRole('heading', { name: 'Tổng quan kho' })).not.toBeInTheDocument()
    },
  )

  it('removes stale stock and an open mutation form when a session expires during a command', async () => {
    vi.mocked(inventoryService.command).mockRejectedValueOnce(
      new InventoryApiError(401, 'UNAUTHENTICATED', 'Phiên hết hạn'),
    )
    const user = userEvent.setup()
    render(<InventoryPage />)
    await screen.findByText('Công ty A')
    await user.selectOptions(screen.getByRole('combobox', { name: 'Trang kho' }), 'documents')
    await user.click(screen.getByRole('button', { name: 'Tạo phiếu kho' }))
    const dialog = within(screen.getByRole('dialog'))
    await user.selectOptions(dialog.getByLabelText('SKU 1'), 'sku-a')
    await user.type(dialog.getByRole('spinbutton', { name: 'Giá vốn / đơn vị (VND) 1' }), '100')
    await user.click(dialog.getByRole('button', { name: 'Tạo phiếu nháp' }))
    expect(await screen.findByRole('heading', { name: 'Đăng Nhập' })).toBeInTheDocument()
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(screen.queryByText('Công ty A')).not.toBeInTheDocument()
    expect(await screen.findByLabelText('Email')).toBeEnabled()
  })

  it('shows serial coverage and the coverage recorded when warranty was received', async () => {
    const value = snapshot()
    value.permissions.push('warranty.create')
    value.serials = [
      {
        id: 'serial-a',
        serialNumber: 'DEVICE-001',
        skuId: 'sku-a',
        warehouseId: 'warehouse-a',
        status: 'issued',
        warrantyMonths: 24,
        warrantyStartAt: '2025-11-17T00:00:00Z',
        warrantyEndAt: '2027-11-17T00:00:00Z',
      },
    ]
    value.warranties = [
      {
        id: 'warranty-a',
        serialId: 'serial-a',
        customerName: 'Khách hàng A',
        issue: 'Không kết nối',
        status: 'received',
        warrantyValidAtIntake: true,
        warrantyEndsAt: '2027-11-17T00:00:00Z',
      },
    ]
    vi.mocked(inventoryService.load).mockResolvedValue(value)
    const user = userEvent.setup()
    render(<InventoryPage />)
    await screen.findByText('Công ty A')
    await user.selectOptions(screen.getByRole('combobox', { name: 'Trang kho' }), 'audit')
    await user.click(screen.getByRole('button', { name: 'Serial & bảo hành' }))
    expect(screen.getByText('Còn hạn khi tiếp nhận')).toBeInTheDocument()
    expect(screen.getByRole('columnheader', { name: 'Bảo hành từ ngày xuất' })).toBeInTheDocument()
    expect(screen.getAllByText(/2027/)).toHaveLength(2)
  })

  it('accepts a warranty claim for a non-serial order line and marks unverified coverage', async () => {
    const value = snapshot()
    value.permissions.push('warranty.create')
    value.salesOrders = [
      {
        id: 'order-a',
        number: 'SO-1001',
        warehouseId: 'warehouse-a',
        customerReference: '',
        reference: '',
        note: '',
        status: 'fulfilled',
        fulfillmentDocumentId: 'issue-a',
        createdAt: '2026-01-01T00:00:00Z',
        lines: [
          {
            id: 'line-a',
            skuId: 'sku-a',
            sku: 'A-1',
            name: 'Công tắc',
            quantity: 2,
            unitPrice: 100,
            locationId: 'location-a',
            reservationId: null,
            returnedQuantity: 0,
            returnableQuantity: 2,
            customerWarrantyMonths: 12,
            customerWarrantyStartedAt: null,
            customerWarrantyEndsAt: null,
            customerWarrantyStatus: 'reconciliation_required',
          },
        ],
      },
    ]
    value.warranties = [
      {
        id: 'warranty-a',
        serialId: null,
        salesOrderLineId: 'line-a',
        quantity: 1,
        customerName: 'Khách hàng A',
        issue: 'Công tắc chập chờn',
        status: 'received',
        reconciliationStatus: 'pending_reconciliation',
        warrantyValidAtIntake: null,
        warrantyEndsAt: null,
      },
    ]
    vi.mocked(inventoryService.load).mockResolvedValue(value)
    const user = userEvent.setup()
    render(<InventoryPage />)
    await screen.findByText('Công ty A')
    await user.selectOptions(screen.getByRole('combobox', { name: 'Trang kho' }), 'audit')
    await user.click(screen.getByRole('button', { name: 'Serial & bảo hành' }))
    expect(screen.getByText('SO-1001')).toBeInTheDocument()
    expect(screen.getByText('Chờ đối soát chứng từ')).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Tiếp nhận bảo hành' }))
    const dialog = within(screen.getByRole('dialog'))
    await user.selectOptions(dialog.getByLabelText('Dòng đơn bán (hàng không serial)'), 'line-a')
    await user.type(dialog.getByLabelText(/Tên khách hàng/), 'Khách hàng A')
    await user.type(dialog.getByLabelText(/Mô tả lỗi/), 'Công tắc chập chờn')
    await user.click(dialog.getByRole('button', { name: 'Lưu' }))

    await waitFor(() =>
      expect(inventoryService.command).toHaveBeenCalledWith('warranty.create', {
        salesOrderLineId: 'line-a',
        quantity: 1,
        customerName: 'Khách hàng A',
        issue: 'Công tắc chập chờn',
      }),
    )
  })

  it.each([390, 1440])('supports modal keyboard navigation at %ipx viewport', async (width) => {
    Object.defineProperty(window, 'innerWidth', {
      configurable: true,
      writable: true,
      value: width,
    })
    const user = userEvent.setup()
    render(<InventoryPage />)
    await screen.findByText('Công ty A')
    await user.selectOptions(screen.getByRole('combobox', { name: 'Trang kho' }), 'documents')
    const trigger = screen.getByRole('button', { name: 'Tạo phiếu kho' })
    await user.click(trigger)
    const dialog = screen.getByRole('dialog', { name: 'Tạo chứng từ kho' })
    expect(dialog).toHaveFocus()
    await user.tab({ shift: true })
    expect(within(dialog).getByRole('button', { name: 'Tạo phiếu nháp' })).toHaveFocus()
    await user.tab()
    expect(within(dialog).getByRole('button', { name: 'Đóng hộp thoại' })).toHaveFocus()
    await user.keyboard('{Escape}')
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(trigger).toHaveFocus()
  })

  it('shows a normal sign-in prompt for an absent server session without inventing stock', async () => {
    vi.mocked(inventoryService.load).mockRejectedValue(
      new InventoryApiError(401, 'UNAUTHENTICATED', 'Cần đăng nhập'),
    )
    render(<InventoryPage />)
    expect(await screen.findByRole('heading', { name: 'Đăng Nhập' })).toBeInTheDocument()
    await screen.findByLabelText('Email')
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
    expect(
      screen.queryByRole('heading', { name: 'Tồn theo SKU · kho · vị trí' }),
    ).not.toBeInTheDocument()
  })

  it('creates a receipt draft and leaves approval/posting separate', async () => {
    const user = userEvent.setup()
    render(<InventoryPage />)
    await screen.findByText('Công ty A')
    expect(screen.queryByRole('button', { name: 'Đơn bán liên kết kho' })).not.toBeInTheDocument()
    await user.selectOptions(screen.getByRole('combobox', { name: 'Trang kho' }), 'documents')
    await user.click(screen.getByRole('button', { name: 'Tạo phiếu kho' }))
    const dialog = within(screen.getByRole('dialog', { name: 'Tạo chứng từ kho' }))
    await user.selectOptions(dialog.getByRole('combobox', { name: 'SKU 1' }), 'sku-a')
    await user.type(dialog.getByRole('spinbutton', { name: 'Giá vốn / đơn vị (VND) 1' }), '100')
    await user.click(dialog.getByRole('button', { name: 'Tạo phiếu nháp' }))
    await waitFor(() =>
      expect(inventoryService.command).toHaveBeenCalledWith(
        'document.create',
        expect.objectContaining({
          type: 'receipt',
          warehouseId: 'warehouse-a',
          lines: [{ skuId: 'sku-a', quantity: 1, unitCost: 100 }],
        }),
      ),
    )
    expect(inventoryService.command).toHaveBeenCalledTimes(1)
    expect(await screen.findByRole('status')).toHaveTextContent('Máy chủ đã xác nhận')
  })

  it('does not offer standalone purchase receipts to warehouse managers', async () => {
    const data = snapshot()
    data.actor.role = 'manager'
    data.permissions.push('purchaseOrder.receive')
    vi.mocked(inventoryService.load).mockResolvedValue(data)
    const user = userEvent.setup()

    render(<InventoryPage />)
    await screen.findByText('Công ty A')
    await user.selectOptions(screen.getByRole('combobox', { name: 'Trang kho' }), 'documents')

    await user.click(screen.getByRole('button', { name: 'Tạo phiếu kho' }))
    const dialog = within(screen.getByRole('dialog', { name: 'Tạo chứng từ kho' }))
    const type = dialog.getByRole('combobox', { name: 'Loại chứng từ' })
    expect(type).toHaveValue('issue')

    await user.selectOptions(type, 'receipt')
    expect(dialog.getByRole('combobox', { name: 'Phiếu xuất gốc đã ghi sổ' })).toBeRequired()
    expect(dialog.getByText(/chỉ dùng cho hàng khách trả/)).toBeInTheDocument()
    expect(dialog.queryByRole('combobox', { name: 'Nhà cung cấp' })).not.toBeInTheDocument()
  })

  it('reserves stock at the selected warehouse location', async () => {
    const data = snapshot()
    data.permissions.push('reservation.create')
    data.locations = [{ id: 'shelf-a', warehouseId: 'warehouse-a', code: 'A-1', name: 'Kệ A' }]
    vi.mocked(inventoryService.load).mockResolvedValue(data)
    const user = userEvent.setup()
    render(<InventoryPage />)
    await screen.findByText('Công ty A')
    await user.selectOptions(screen.getByRole('combobox', { name: 'Trang kho' }), 'audit')
    await user.click(screen.getByRole('button', { name: 'Giữ chỗ' }))
    await user.click(screen.getByRole('button', { name: 'Tạo giữ chỗ' }))
    const dialog = within(screen.getByRole('dialog', { name: 'Giữ chỗ tồn kho' }))
    await user.selectOptions(dialog.getByLabelText('Kho *'), 'warehouse-a')
    await user.selectOptions(dialog.getByLabelText('Vị trí giữ hàng'), 'shelf-a')
    await user.selectOptions(dialog.getByLabelText('Hàng hóa *'), 'sku-a')
    await user.type(dialog.getByLabelText('Mã đơn / tham chiếu *'), 'ORDER-1')
    await user.click(dialog.getByRole('button', { name: 'Lưu' }))
    await waitFor(() =>
      expect(inventoryService.command).toHaveBeenCalledWith('reservation.create', {
        warehouseId: 'warehouse-a',
        locationId: 'shelf-a',
        skuId: 'sku-a',
        quantity: 1,
        reference: 'ORDER-1',
      }),
    )
  })

  it('requires an original posted issue and derives return cost from its remaining carrying value', async () => {
    const data = snapshot()
    data.documents.push({
      id: 'issue-a',
      number: 'PX-1',
      type: 'issue',
      status: 'posted',
      warehouseId: 'warehouse-a',
      targetWarehouseId: null,
      supplierId: null,
      reference: 'ORDER-1',
      reason: '',
      createdAt: '2026-11-17T00:00:00Z',
      postedAt: '2026-11-17T00:00:00Z',
      lines: [
        {
          id: 'line-a',
          skuId: 'sku-a',
          locationId: null,
          targetLocationId: null,
          quantity: 3,
          unitCost: 0,
          inventoryValue: 100,
          serialNumbers: [],
        },
      ],
    })
    vi.mocked(inventoryService.load).mockResolvedValue(data)
    const user = userEvent.setup()
    render(<InventoryPage />)
    await screen.findByText('Công ty A')
    await user.selectOptions(screen.getByRole('combobox', { name: 'Trang kho' }), 'documents')
    await user.click(screen.getByRole('button', { name: 'Tạo phiếu kho' }))
    const dialog = within(screen.getByRole('dialog', { name: 'Tạo chứng từ kho' }))
    await user.click(dialog.getByRole('checkbox', { name: 'Nhập lại hàng đã xuất / khách trả' }))
    await user.selectOptions(dialog.getByLabelText('Phiếu xuất gốc đã ghi sổ'), 'issue-a')
    await user.selectOptions(dialog.getByLabelText('SKU 1'), 'sku-a')
    expect(dialog.getByRole('spinbutton', { name: 'Giá vốn / đơn vị (VND) 1' })).toHaveValue(33)
    await user.type(dialog.getByLabelText('Lý do nghiệp vụ *'), 'Khách trả hàng')
    await user.click(dialog.getByRole('button', { name: 'Tạo phiếu nháp' }))
    await waitFor(() =>
      expect(inventoryService.command).toHaveBeenCalledWith(
        'document.create',
        expect.objectContaining({
          sourceDocumentId: 'issue-a',
          returnToStock: true,
          lines: [{ skuId: 'sku-a', quantity: 1, unitCost: 33 }],
        }),
      ),
    )
  })
})
