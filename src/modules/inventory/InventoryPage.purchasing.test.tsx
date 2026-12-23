// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import InventoryPage from './InventoryPage'
import {
  cleanupInventoryPage,
  inventoryService,
  purchaseOrderFixture,
  render,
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
  it('creates a purchase order draft with tenant SKU and supplier references', async () => {
    const data = snapshot()
    data.permissions.push('purchaseOrder.create')
    data.suppliers.push({ id: 'supplier-a', code: 'SUP-1', name: 'Lumi Supply', active: true })
    vi.mocked(inventoryService.load).mockResolvedValue(data)
    vi.mocked(inventoryService.command).mockResolvedValue({
      ...data,
      purchaseOrders: [purchaseOrderFixture()],
    })
    const user = userEvent.setup()
    render(<InventoryPage />)
    await screen.findByText('Công ty A')
    await user.selectOptions(screen.getByRole('combobox', { name: 'Trang kho' }), 'purchasing')
    await user.click(screen.getByRole('button', { name: 'Tạo đơn mua' }))
    const dialog = within(screen.getByRole('dialog', { name: 'Tạo đơn mua hàng' }))
    await user.selectOptions(dialog.getByRole('combobox', { name: 'Kho nhận' }), 'warehouse-a')
    await user.selectOptions(dialog.getByRole('combobox', { name: 'Nhà cung cấp' }), 'supplier-a')
    await user.selectOptions(dialog.getByRole('combobox', { name: 'SKU 1' }), 'sku-a')
    await user.clear(dialog.getByRole('spinbutton', { name: 'Số lượng đặt' }))
    await user.type(dialog.getByRole('spinbutton', { name: 'Số lượng đặt' }), '8')
    await user.type(dialog.getByRole('spinbutton', { name: 'Giá vốn / đơn vị (VND)' }), '250000')
    await user.type(dialog.getByRole('textbox', { name: 'Mã tham chiếu' }), 'WEB-1001')
    await user.click(dialog.getByRole('button', { name: 'Tạo đơn nháp' }))
    await waitFor(() =>
      expect(inventoryService.command).toHaveBeenCalledWith('purchaseOrder.create', {
        warehouseId: 'warehouse-a',
        supplierId: 'supplier-a',
        reference: 'WEB-1001',
        lines: [{ skuId: 'sku-a', quantity: 8, unitCost: 250000 }],
      }),
    )
    expect(await screen.findByText('PO-1001')).toBeInTheDocument()
  })

  it('creates a restock request directly from the warehouse purchase tab', async () => {
    const data = snapshot()
    data.permissions.push('purchaseRequest.create', 'purchaseRequest.read')
    vi.mocked(inventoryService.load).mockResolvedValue(data)
    vi.mocked(inventoryService.command).mockResolvedValue({
      ...data,
      purchaseRequests: [
        {
          id: 'request-new',
          number: 'RR-20261117-002',
          warehouseId: 'warehouse-a',
          status: 'open',
          sourceReference: '',
          note: 'Tồn kho sắp hết',
          createdBy: 'user-a',
          createdAt: '2026-11-17T09:00:00Z',
          purchaseOrderId: null,
          purchaseOrderNumber: null,
          lines: [{ id: 'request-line-new', skuId: 'sku-a', requestedQuantity: 8 }],
        },
      ],
    })
    const user = userEvent.setup()
    render(<InventoryPage />)
    await screen.findByText('Công ty A')
    await user.selectOptions(screen.getByRole('combobox', { name: 'Trang kho' }), 'purchasing')
    await user.click(screen.getByRole('button', { name: 'Tạo yêu cầu nhập hàng' }))
    const dialog = within(screen.getByRole('dialog', { name: 'Tạo yêu cầu nhập hàng' }))
    await dialog.findByRole('combobox', { name: 'Kho cần bổ sung' })
    await user.selectOptions(
      dialog.getByRole('combobox', { name: 'Kho cần bổ sung' }),
      'warehouse-a',
    )
    await user.selectOptions(dialog.getByRole('combobox', { name: 'Sản phẩm 1' }), 'sku-a')
    await user.clear(dialog.getByRole('spinbutton', { name: 'Tổng số lượng cần có' }))
    await user.type(dialog.getByRole('spinbutton', { name: 'Tổng số lượng cần có' }), '8')
    await user.type(dialog.getByRole('textbox', { name: 'Ghi chú' }), 'Tồn kho sắp hết')
    await user.click(dialog.getByRole('button', { name: 'Tạo yêu cầu' }))
    await waitFor(() =>
      expect(inventoryService.command).toHaveBeenCalledWith('purchaseRequest.create', {
        warehouseId: 'warehouse-a',
        sourceReference: '',
        note: 'Tồn kho sắp hết',
        lines: [{ skuId: 'sku-a', requestedQuantity: 8 }],
      }),
    )
    expect(await screen.findByText('RR-20261117-002')).toBeInTheDocument()
  })

  it('lets a manager create a purchase proposal from a restock request', async () => {
    const data = snapshot()
    data.permissions.push('purchaseRequest.read', 'purchaseRequest.manage', 'purchaseOrder.create')
    data.suppliers.push({ id: 'supplier-a', code: 'SUP-1', name: 'Lumi Supply', active: true })
    data.purchaseRequests = [
      {
        id: 'request-a',
        number: 'RR-20261117-001',
        warehouseId: 'warehouse-a',
        status: 'open',
        sourceReference: 'conversation:conv-1',
        note: '',
        createdBy: 'staff-a',
        createdAt: '2026-11-17T09:00:00Z',
        purchaseOrderId: null,
        purchaseOrderNumber: null,
        lines: [{ id: 'request-line-a', skuId: 'sku-a', requestedQuantity: 4 }],
      },
    ]
    vi.mocked(inventoryService.load).mockResolvedValue(data)
    vi.mocked(inventoryService.command).mockResolvedValue({
      ...data,
      purchaseOrders: [purchaseOrderFixture()],
    })
    const user = userEvent.setup()
    render(<InventoryPage />)
    await screen.findByText('Công ty A')
    await user.selectOptions(screen.getByRole('combobox', { name: 'Trang kho' }), 'purchasing')
    await user.click(screen.getByRole('button', { name: 'Lập đề xuất mua' }))
    const dialog = within(screen.getByRole('dialog', { name: 'Tạo đơn mua hàng' }))
    await user.selectOptions(dialog.getByRole('combobox', { name: 'Nhà cung cấp' }), 'supplier-a')
    expect(dialog.getByRole('spinbutton', { name: 'Số lượng đặt' })).toHaveValue(4)
    await user.type(dialog.getByRole('spinbutton', { name: 'Giá vốn / đơn vị (VND)' }), '250000')
    await user.click(dialog.getByRole('button', { name: 'Tạo đơn nháp' }))
    await waitFor(() =>
      expect(inventoryService.command).toHaveBeenCalledWith(
        'purchaseOrder.create',
        expect.objectContaining({
          warehouseId: 'warehouse-a',
          supplierId: 'supplier-a',
          restockRequestId: 'request-a',
          lines: [{ skuId: 'sku-a', quantity: 4, unitCost: 250000 }],
        }),
      ),
    )
  })

  it('approves and cancels purchase orders through permissioned commands', async () => {
    let value = snapshot()
    value.permissions.push('purchaseOrder.approve', 'purchaseOrder.cancel')
    const draft = purchaseOrderFixture()
    value.purchaseOrders = [draft]
    vi.mocked(inventoryService.load).mockResolvedValue(value)
    vi.mocked(inventoryService.command).mockImplementation(async (action) => {
      const status = action === 'purchaseOrder.approve' ? 'approved' : 'cancelled'
      value = {
        ...value,
        purchaseOrders: [
          { ...draft, status, approvedBy: 'user-a', approvedAt: '2026-11-17T01:00:00Z' },
        ],
      }
      return value
    })
    const user = userEvent.setup()
    render(<InventoryPage />)
    await screen.findByText('Công ty A')
    await user.selectOptions(screen.getByRole('combobox', { name: 'Trang kho' }), 'purchasing')
    await user.click(screen.getByRole('button', { name: 'Duyệt đơn' }))
    await waitFor(() =>
      expect(inventoryService.command).toHaveBeenCalledWith('purchaseOrder.approve', {
        id: 'purchase-a',
      }),
    )
    await user.click(await screen.findByRole('button', { name: 'Hủy đơn' }))
    await waitFor(() =>
      expect(inventoryService.command).toHaveBeenLastCalledWith('purchaseOrder.cancel', {
        id: 'purchase-a',
      }),
    )
  })
})
