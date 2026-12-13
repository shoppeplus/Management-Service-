// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest'
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { InventorySnapshot } from './types'
import { InventoryExportModal } from './export/InventoryExportModal'

vi.mock('./export/exportService', () => ({
  queryWarehouseExport: vi.fn(),
}))
import { queryWarehouseExport } from './export/exportService'

const makeSnapshot = (withCost: boolean): InventorySnapshot => ({
  tenant: { id: 'tenant-a', name: 'Công ty A', config: {} },
  actor: { userId: 'user-a', role: 'owner' },
  permissions: ['document.create', 'document.approve', 'document.post', 'accounting.read'],
  warehouses: [{ id: 'warehouse-a', code: 'HN', name: 'Kho Hà Nội', address: '', active: true }],
  locations: [],
  suppliers: [],
  skus: [
    {
      id: 'sku-a',
      sku: 'A-1',
      name: 'Sản phẩm mẫu',
      category: 'Điện tử',
      unit: 'Cái',
      serialTracked: false,
      reorderPoint: 2,
      maxStock: 10,
      leadTimeDays: 7,
      active: true,
    },
  ],
  balances: [
    {
      warehouseId: 'warehouse-a',
      locationId: null,
      skuId: 'sku-a',
      onHand: 5,
      reserved: 1,
      damaged: 0,
      warranty: 0,
      available: 4,
      ...(withCost ? { inventoryValue: 500, averageCost: 100 } : {}),
      updatedAt: '2026-12-01T09:00:00Z',
    },
  ],
  documents: [],
  purchaseRequests: [],
  purchaseOrders: [],
  salesOrders: [],
  ledger: [],
  reservations: [],
  counts: [],
  serials: [],
  warranties: [],
  auditEvents: [],
  metrics: {},
})

const mockPreview = (canViewCost: boolean) => {
  vi.mocked(queryWarehouseExport).mockResolvedValue({
    tenantName: 'Công ty A',
    actor: { userId: 'user-a', role: 'owner', name: 'Owner A' },
    generatedAt: '2026-12-09T15:00:00.000Z',
    canViewCost,
    datasets: {
      stock_balances: {
        rows: [{ sku: 'A-1', name: 'Sản phẩm mẫu', available: 4, reserved: 1 }],
        totalRows: 1,
        truncated: false,
      },
      sku_catalog: {
        rows: [
          {
            sku: 'A-1',
            name: 'Sản phẩm mẫu',
            category: 'Điện tử',
            price: 250000,
            available: 4,
            reserved: 1,
          },
        ],
        totalRows: 1,
        truncated: false,
      },
    },
  })
}

beforeEach(() => {
  localStorage.clear()
  mockPreview(true)
})
afterEach(() => {
  cleanup()
  vi.resetAllMocks()
})

describe('InventoryExportModal', () => {
  it('updates preview columns when choosing the sales preset and removing a column', async () => {
    const user = userEvent.setup()
    render(
      <InventoryExportModal
        data={makeSnapshot(true)}
        initialFilters={{
          warehouseId: 'warehouse-a',
          category: '',
          search: '',
          fromDate: '',
          toDate: '',
        }}
        close={() => {}}
      />,
    )
    await screen.findByRole('columnheader', { name: 'Tồn khả dụng' })
    await user.click(screen.getByRole('button', { name: 'Báo cáo Tồn bán hàng (Không giá vốn)' }))
    const price = await screen.findByRole('checkbox', { name: 'Giá bán VND' })
    expect(await screen.findByRole('columnheader', { name: 'Giá bán VND' })).toBeInTheDocument()
    await user.click(price)
    await waitFor(() =>
      expect(screen.queryByRole('columnheader', { name: 'Giá bán VND' })).not.toBeInTheDocument(),
    )
    expect(screen.getByRole('columnheader', { name: 'Mã SKU' })).toBeInTheDocument()
  })

  it('hides every cost column when the loaded snapshot has been redacted', async () => {
    mockPreview(false)
    render(<InventoryExportModal data={makeSnapshot(false)} initialFilters={{}} close={() => {}} />)
    await waitFor(() => expect(queryWarehouseExport).toHaveBeenCalled())
    const columns = screen.getByRole('group', { name: 'Cột · Tồn kho' })
    expect(within(columns).queryByRole('checkbox', { name: 'Giá vốn bình quân' })).toBeNull()
    expect(within(columns).queryByRole('checkbox', { name: 'Giá trị tồn kho' })).toBeNull()
  })

  it('reorders both the column list and preview headers via drag and drop', async () => {
    render(<InventoryExportModal data={makeSnapshot(true)} initialFilters={{}} close={() => {}} />)
    await screen.findByRole('columnheader', { name: 'Tồn khả dụng' })
    const columnsGroup = screen.getByRole('group', { name: 'Cột · Tồn kho' })
    const sourceRow = within(columnsGroup).getByRole('checkbox', { name: 'Kho' }).closest('div')!
    const targetRow = within(columnsGroup).getByRole('checkbox', { name: 'Mã SKU' }).closest('div')!

    const dataTransfer = {
      data: '' as string,
      effectAllowed: 'move',
      dropEffect: 'move',
      setData(_type: string, val: string) {
        this.data = val
      },
      getData() {
        return this.data
      },
    }
    fireEvent.dragStart(sourceRow, { dataTransfer })
    fireEvent.dragOver(targetRow, { dataTransfer, clientY: 0 })
    fireEvent.drop(targetRow, { dataTransfer })
    fireEvent.dragEnd(sourceRow)

    const headers = screen.getAllByRole('columnheader').map((header) => header.textContent)
    expect(headers[0]).toBe('Kho')
    expect(headers[1]).toBe('Mã SKU')
    const checkboxes = within(columnsGroup).getAllByRole('checkbox')
    expect(checkboxes[0]).toHaveAccessibleName('Kho')
    expect(checkboxes[1]).toHaveAccessibleName('Mã SKU')
  })
})
