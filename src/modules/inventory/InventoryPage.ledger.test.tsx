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
  type InventorySnapshot,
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
  it('WMS-03 shows held units separately from on-hand stock', async () => {
    const data = snapshot()
    data.ledger = [
      {
        id: 'hold-entry',
        sequence: 2,
        warehouseId: 'warehouse-a',
        locationId: null,
        skuId: 'sku-a',
        documentId: null,
        countId: null,
        kind: 'reserved',
        quantity: 0,
        valueChange: 0,
        onHandAfter: 8,
        reservationId: 'hold-01',
        reservedDelta: 3,
        reservedAfter: 5,
        createdAt: '2026-11-01T00:00:00Z',
      },
    ]
    vi.mocked(inventoryService.load).mockResolvedValue(data)
    const user = userEvent.setup()
    render(<InventoryPage />)
    await screen.findByText('Công ty A')
    await user.selectOptions(screen.getByRole('combobox', { name: 'Trang kho' }), 'audit')
    await user.click(screen.getByRole('button', { name: 'Sổ cái & Nhật ký' }))
    const row = screen.getByRole('row', { name: /Giữ hàng.*hold-01/ })
    expect(within(row).getByText('Giữ: +3')).toBeInTheDocument()
    expect(within(row).getByText('Đang giữ: 5')).toBeInTheDocument()
    expect(within(row).getByText('8')).toBeInTheDocument()
  })
  it('tracks partial receipts only after the linked receiving document is posted', async () => {
    const approved = purchaseOrderFixture('approved')
    let value: InventorySnapshot = {
      ...snapshot(),
      permissions: ['purchaseOrder.receive', 'document.approve', 'document.post'],
      purchaseOrders: [approved],
    }
    vi.mocked(inventoryService.load).mockResolvedValue(value)
    vi.mocked(inventoryService.command).mockImplementation(async (action) => {
      if (action === 'purchaseOrder.receive') {
        const receivedDraft = {
          id: 'receiving-a',
          number: 'PN-1001',
          type: 'receipt' as const,
          status: 'draft' as const,
          warehouseId: 'warehouse-a',
          targetWarehouseId: null,
          supplierId: 'supplier-a',
          reference: 'PO-1001',
          reason: '',
          createdAt: '2026-11-17T02:00:00Z',
          postedAt: null,
          purchaseOrderId: 'purchase-a',
          lines: [
            {
              id: 'receiving-line-a',
              skuId: 'sku-a',
              locationId: null,
              targetLocationId: null,
              quantity: 2,
              unitCost: 250000,
              inventoryValue: null,
              serialNumbers: [],
              purchaseOrderLineId: 'purchase-line-a',
            },
          ],
        }
        value = {
          ...value,
          documents: [
            receivedDraft,
            {
              ...receivedDraft,
              id: 'other',
              number: 'PN-2002',
              purchaseOrderId: 'other-order',
              status: 'posted',
            },
          ],
          purchaseOrders: [
            {
              ...approved,
              receiptDocumentIds: ['receiving-a'],
              lines: [{ ...approved.lines[0], pendingReceiptQuantity: 2 }],
            },
          ],
          result: { id: 'receiving-a', number: 'PN-1001', purchaseOrderId: 'purchase-a' },
        }
      } else if (action === 'document.approve') {
        value = {
          ...value,
          documents: value.documents.map((document) =>
            document.id === 'receiving-a' ? { ...document, status: 'approved' } : document,
          ),
        }
      } else if (action === 'document.post') {
        value = {
          ...value,
          documents: value.documents.map((document) =>
            document.id !== 'receiving-a'
              ? document
              : {
                  ...document,
                  status: 'posted',
                  postedAt: '2026-11-17T03:00:00Z',
                },
          ),
          purchaseOrders: [
            {
              ...approved,
              status: 'partial',
              receiptDocumentIds: ['receiving-a'],
              lines: [
                {
                  ...approved.lines[0],
                  receivedQuantity: 2,
                  outstandingQuantity: 3,
                  pendingReceiptQuantity: 0,
                },
              ],
            },
          ],
        }
      }
      return value
    })
    const user = userEvent.setup()
    render(<InventoryPage />)
    await screen.findByText('Công ty A')
    await user.selectOptions(screen.getByRole('combobox', { name: 'Trang kho' }), 'purchasing')
    await user.click(screen.getByRole('button', { name: 'Nhận theo đơn' }))
    const dialog = within(screen.getByRole('dialog', { name: 'Nhận hàng · PO-1001' }))
    await user.clear(dialog.getByRole('spinbutton', { name: 'Số lượng nhận' }))
    await user.type(dialog.getByRole('spinbutton', { name: 'Số lượng nhận' }), '2')
    await user.click(dialog.getByRole('button', { name: 'Tạo phiếu nhận nháp' }))
    await waitFor(() =>
      expect(inventoryService.command).toHaveBeenCalledWith('purchaseOrder.receive', {
        id: 'purchase-a',
        lines: [{ purchaseOrderLineId: 'purchase-line-a', quantity: 2 }],
      }),
    )
    await user.selectOptions(screen.getByRole('combobox', { name: 'Trang kho' }), 'purchasing')
    expect(screen.getByText(/5 \/ 0 \/ 2 \/ 5/)).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Xem phiếu nhận' }))
    expect(await screen.findByRole('button', { name: 'PN-1001' })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'PN-2002' })).not.toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Bỏ lọc đơn mua' }))
    expect(screen.getByRole('button', { name: 'PN-2002' })).toBeInTheDocument()
    await user.click(await screen.findByRole('button', { name: 'Duyệt' }))
    await user.click(await screen.findByRole('button', { name: 'Ghi sổ' }))
    await waitFor(() =>
      expect(inventoryService.command).toHaveBeenLastCalledWith('document.post', {
        id: 'receiving-a',
      }),
    )
    await user.selectOptions(screen.getByRole('combobox', { name: 'Trang kho' }), 'purchasing')
    expect(screen.getByText('Nhận một phần')).toBeInTheDocument()
    expect(screen.getByText(/5 \/ 2 \/ 0 \/ 3/)).toBeInTheDocument()
  })

  it('loads and merges older ledger pages without duplicating existing entries', async () => {
    const data = snapshot()
    data.ledger = Array.from({ length: 200 }, (_, index) => ({
      id: `ledger-${200 - index}`,
      sequence: 200 - index,
      warehouseId: 'warehouse-a',
      locationId: null,
      skuId: 'sku-a',
      documentId: null,
      countId: null,
      kind: 'receipt',
      quantity: 1,
      valueChange: 100,
      onHandAfter: 200 - index,
      valueAfter: (200 - index) * 100,
      createdAt: `2026-11-${String((index % 28) + 1).padStart(2, '0')}T00:00:00Z`,
    }))
    data.pagination = { ledgerLimit: 200, nextBeforeSequence: 1 }
    vi.mocked(inventoryService.load)
      .mockResolvedValueOnce(data)
      .mockResolvedValueOnce({
        ...snapshot(),
        ledger: [
          {
            ...data.ledger[0],
            id: 'ledger-1',
            sequence: 1,
            onHandAfter: 1,
            valueAfter: 100,
            createdAt: '2026-10-31T00:00:00Z',
          },
        ],
        pagination: { ledgerLimit: 200, nextBeforeSequence: null },
      })
    const user = userEvent.setup()
    render(<InventoryPage />)
    await screen.findByText('Công ty A')
    await user.selectOptions(screen.getByRole('combobox', { name: 'Trang kho' }), 'audit')
    await user.click(screen.getByRole('button', { name: 'Sổ cái & Nhật ký' }))
    await user.click(screen.getByRole('button', { name: 'Tải biến động cũ hơn' }))
    await waitFor(() =>
      expect(inventoryService.load).toHaveBeenLastCalledWith({
        ledgerLimit: 200,
        beforeSequence: 1,
      }),
    )
    expect(screen.queryByRole('button', { name: 'Tải biến động cũ hơn' })).not.toBeInTheDocument()
    expect(within(screen.getAllByRole('table')[0]).getAllByRole('row')).toHaveLength(201)
  })
})
