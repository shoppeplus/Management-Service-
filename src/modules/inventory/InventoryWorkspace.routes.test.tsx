// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import InventoryPage from './InventoryPage'
import { inventoryService as warrantyService } from '../../services/inventory'
import {
  cleanupInventoryPage,
  inventoryService,
  purchaseOrderFixture,
  render,
  renderProtected,
  resetInventoryMocks,
  screen,
  snapshot,
  userEvent,
  within,
} from './InventoryPage.testing'

vi.mock('./service', async (importOriginal) => {
  const original = await importOriginal<typeof import('./service')>()
  return {
    ...original,
    inventoryService: {
      ...original.inventoryService,
      load: vi.fn(),
      checkSession: vi.fn(),
      login: vi.fn(),
      register: vi.fn(),
      logout: vi.fn(),
      command: vi.fn(),
      warrantyAging: vi.fn(),
    },
  }
})

beforeEach(resetInventoryMocks)
afterEach(cleanupInventoryPage)

describe('Inventory workspace routes', () => {
  it('opens only the selected shelf and retains stock filters on return', async () => {
    const data = snapshot()
    const balance = data.balances[0]
    const lot = {
      id: 'first',
      sourceDocumentId: 'receipt-1',
      supplierWarrantyEndsAt: '2027-03-01T00:00:00Z',
      warehouseId: balance.warehouseId,
      skuId: balance.skuId,
      locationId: 'A & B',
      provenance: 'receipt' as const,
      receivedAt: '2026-11-17T09:00:00Z',
      warrantyEndsAt: null,
      quantityReceived: 8,
      quantityRemaining: 5,
    }
    data.documents = [
      {
        id: 'receipt-1',
        number: 'PN-TEST',
        type: 'receipt',
        status: 'posted',
        warehouseId: balance.warehouseId,
        targetWarehouseId: null,
        supplierId: null,
        reference: 'REF-1',
        reason: '',
        createdAt: lot.receivedAt,
        postedAt: lot.receivedAt,
        lines: [],
      },
    ]
    data.balances = [
      { ...balance, locationId: lot.locationId, lots: [lot] },
      {
        ...balance,
        locationId: 'other',
        lots: [{ ...lot, id: 'second', locationId: 'other', quantityRemaining: 7 }],
      },
    ]
    vi.mocked(inventoryService.load).mockResolvedValue(data)
    const user = userEvent.setup()
    renderProtected('/inventory/stock', <InventoryPage />)
    const input = await screen.findByRole('textbox', { name: 'Tìm tên hàng hoặc SKU' })
    await user.type(input, 'A-1')
    await user.click(screen.getAllByRole('link', { name: 'Xem lô FEFO' })[0])
    expect(screen.getByRole('heading', { name: 'Chi tiết lô FEFO' })).toBeVisible()
    expect(screen.getByText('5 Cái')).toBeVisible()
    expect(screen.queryByText('7 Cái')).toBeNull()
    expect(screen.getByText('PN-TEST')).toBeVisible()
    await user.click(screen.getByRole('button', { name: 'Xem lô first' }))
    const trace = screen.getByRole('dialog')
    expect(trace).toHaveTextContent('REF-1')
    expect(trace).toHaveTextContent('5 / 8 Cái')
    expect(trace).toHaveTextContent('2027')
    await user.keyboard('{Escape}')
    await user.click(screen.getByRole('link', { name: 'Quay lại tồn kho' }))
    expect(screen.getByRole('textbox', { name: 'Tìm tên hàng hoặc SKU' })).toHaveValue('A-1')
  })

  it('handles an unavailable lot location on direct navigation', async () => {
    vi.mocked(inventoryService.load).mockResolvedValue(snapshot())
    renderProtected(
      '/inventory/stock/lots?sku=sku-a&warehouse=warehouse-a&location=unknown',
      <InventoryPage />,
    )
    expect(await screen.findByText('Không tìm thấy tồn kho tại vị trí này.')).toBeVisible()
    expect(screen.queryByRole('table')).toBeNull()
  })

  it('opens the confirmed order behind the packing task', async () => {
    const data = snapshot()
    data.permissions = ['salesOrder.fulfill']
    data.salesOrders = [
      {
        id: 'order-1',
        number: 'SO-001',
        status: 'confirmed',
        warehouseId: 'warehouse-a',
        reference: '',
        note: '',
        customerReference: 'Customer',
        fulfillmentDocumentId: null,
        createdAt: '2026-11-17T09:00:00Z',
        lines: [],
      },
    ]
    vi.mocked(inventoryService.load).mockResolvedValue(data)
    const user = userEvent.setup()
    render(<InventoryPage />)
    await user.click(await screen.findByRole('link', { name: /Đơn chờ đóng gói/ }))
    expect(screen.getByText('SO-001')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Đóng gói / xuất kho' })).toBeEnabled()
  })

  it('hides empty work queues and shows only tasks the user can open', async () => {
    const data = snapshot()
    data.permissions = ['purchaseOrder.receive']
    data.purchaseOrders = [purchaseOrderFixture('approved')]
    vi.mocked(inventoryService.load).mockResolvedValue(data)
    render(<InventoryPage />)
    const queue = within(await screen.findByRole('region', { name: 'Việc cần xử lý' }))
    expect(queue.getAllByRole('link')).toHaveLength(1)
    expect(queue.getByRole('link', { name: /Đơn mua đang xử lý/ })).toHaveAttribute(
      'href',
      '/inventory/purchasing',
    )
    expect(queue.queryByText('Phiếu kho nháp')).not.toBeInTheDocument()
  })

  it('shows one empty state when there is no outstanding work', async () => {
    const data = snapshot()
    data.permissions = ['purchaseOrder.receive']
    vi.mocked(inventoryService.load).mockResolvedValue(data)
    render(<InventoryPage />)
    const queue = within(await screen.findByRole('region', { name: 'Việc cần xử lý' }))
    expect(queue.getByRole('status')).toHaveTextContent('Hiện không có việc cần xử lý.')
    expect(queue.queryByRole('link')).not.toBeInTheDocument()
  })

  it('keeps a failed warranty check visible instead of declaring the queue empty', async () => {
    const data = snapshot()
    data.permissions = ['document.post']
    vi.mocked(inventoryService.load).mockResolvedValue(data)
    const warranty = vi
      .spyOn(warrantyService, 'warrantyAging')
      .mockRejectedValue(new Error('Không tải được cảnh báo bảo hành'))
    try {
      render(<InventoryPage />)
      const queue = within(await screen.findByRole('region', { name: 'Việc cần xử lý' }))
      expect(await queue.findByRole('alert')).toHaveTextContent('Không tải được cảnh báo bảo hành')
      expect(queue.queryByText('Hiện không có việc cần xử lý.')).not.toBeInTheDocument()
    } finally {
      warranty.mockRestore()
    }
  })

  it('omits redundant filters for a single warehouse and category', async () => {
    vi.mocked(inventoryService.load).mockResolvedValue(snapshot())
    renderProtected('/inventory/stock', <InventoryPage />)
    expect(await screen.findByRole('textbox', { name: 'Tìm tên hàng hoặc SKU' })).toBeVisible()
    expect(screen.queryByRole('combobox', { name: 'Kho' })).toBeNull()
    expect(screen.queryByRole('combobox', { name: 'Nhóm hàng' })).toBeNull()
  })

  it('keeps bulk expiry off overview and shows reservations across warehouses', async () => {
    const data = snapshot()
    data.permissions.push('reservation.release', 'reservation.expireStale')
    data.warehouses.push({ ...data.warehouses[0], id: 'warehouse-b', name: 'Kho B' })
    data.reservations = [
      {
        id: 'r1',
        reference: 'REF-B',
        warehouseId: 'warehouse-b',
        skuId: 'sku-a',
        status: 'active',
        quantity: 1,
        expiresAt: '2020-01-01T00:00:00Z',
      },
    ]
    vi.mocked(inventoryService.load).mockResolvedValue(data)
    const user = userEvent.setup()
    render(<InventoryPage />)
    await user.selectOptions(await screen.findByRole('combobox', { name: 'Kho' }), 'warehouse-a')
    expect(screen.queryByRole('button', { name: /Giải phóng/ })).toBeNull()
    await user.click(screen.getByRole('link', { name: /Giữ hàng quá hạn/ }))
    expect(screen.getByText('REF-B')).toBeVisible()
    expect(screen.getByRole('button', { name: /quá hạn ở tất cả kho/ })).toBeVisible()
    expect(inventoryService.command).not.toHaveBeenCalled()
  })

  it('switches pages immediately and preserves the snapshot and warehouse filter', async () => {
    const data = snapshot()
    data.warehouses.push({ ...data.warehouses[0], id: 'warehouse-b', name: 'Kho B' })
    data.permissions.push('purchaseOrder.create')
    vi.mocked(inventoryService.load).mockResolvedValue(data)
    const user = userEvent.setup()
    render(<InventoryPage />)
    await screen.findByRole('heading', { name: 'Tổng quan kho' })
    expect(inventoryService.load).toHaveBeenCalledTimes(1)

    await user.selectOptions(screen.getByRole('combobox', { name: 'Trang kho' }), 'stock')
    await screen.findByRole('heading', { name: 'Tồn theo SKU · kho · vị trí' })
    expect(inventoryService.load).toHaveBeenCalledTimes(1)
    await user.selectOptions(screen.getByRole('combobox', { name: 'Kho' }), 'warehouse-a')
    await user.selectOptions(screen.getByRole('combobox', { name: 'Trang kho' }), 'purchasing')
    await screen.findByRole('heading', { name: 'Đơn mua hàng và tiến độ nhận' })
    await user.selectOptions(screen.getByRole('combobox', { name: 'Trang kho' }), 'stock')

    expect(screen.getByRole('combobox', { name: 'Kho' })).toHaveValue('warehouse-a')
    expect(inventoryService.load).toHaveBeenCalledTimes(1)
  })
})
