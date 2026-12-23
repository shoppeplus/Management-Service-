// @vitest-environment jsdom
/* eslint-disable react-refresh/only-export-components */
import '@testing-library/jest-dom/vitest'
import { cleanup, render as renderDom, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import type { ReactNode } from 'react'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { vi } from 'vitest'
import InventoryAuthPage from '../modules/inventory/InventoryAuthPage'
import {
  inventoryService as shared,
  workspaceService,
  InventoryApiError,
} from '../modules/inventory/service'
import type { InventorySnapshot, PurchaseOrder } from '../modules/inventory/types'

const inventoryService = { ...shared, ...workspaceService }
export type { InventorySnapshot }

export const render = (ui: ReactNode) =>
  renderDom(
    <MemoryRouter initialEntries={['/inventory']}>
      <Routes>
        <Route path="/inventory/*" element={ui} />
        <Route path="/products" element={<h1>Products opened</h1>} />
        <Route path="/login" element={<InventoryAuthPage />} />
        <Route path="/register" element={<InventoryAuthPage />} />
      </Routes>
    </MemoryRouter>,
  )
export const renderAuth = (path = '/login', from = '/inventory') =>
  renderDom(
    <MemoryRouter initialEntries={[{ pathname: path, state: { from } }]}>
      <Routes>
        <Route path="/login" element={<InventoryAuthPage />} />
        <Route path="/register" element={<InventoryAuthPage />} />
        <Route path="/inventory/*" element={<h1>Inventory opened</h1>} />
        <Route path="/products" element={<h1>Products opened</h1>} />
      </Routes>
    </MemoryRouter>,
  )
export const renderProtected = (path: string, ui: ReactNode) =>
  renderDom(
    <MemoryRouter initialEntries={[path]}>
      <Routes>
        <Route path="/inventory/*" element={ui} />
        <Route path="/login" element={<InventoryAuthPage />} />
        <Route path="/register" element={<InventoryAuthPage />} />
      </Routes>
    </MemoryRouter>,
  )

export const snapshot = (): InventorySnapshot => ({
  tenant: { id: 'tenant-a', name: 'Công ty A', config: {} },
  actor: { userId: 'user-a', role: 'owner' },
  permissions: ['warehouse.create', 'document.create', 'document.approve', 'document.post'],
  warehouses: [{ id: 'warehouse-a', code: 'HN', name: 'Kho Hà Nội', address: '', active: true }],
  locations: [],
  suppliers: [],
  skus: [
    {
      id: 'sku-a',
      sku: 'A-1',
      name: 'Công tắc',
      category: 'Điện',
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
      inventoryValue: 500,
      averageCost: 100,
      updatedAt: '2026-11-17T09:00:00Z',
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
export const purchaseOrderFixture = (status: PurchaseOrder['status'] = 'draft'): PurchaseOrder => ({
  id: 'purchase-a',
  number: 'PO-1001',
  warehouseId: 'warehouse-a',
  supplierId: 'supplier-a',
  status,
  reference: 'WEB-1001',
  note: '',
  createdBy: 'user-a',
  approvedBy: status === 'draft' ? null : 'user-a',
  createdAt: '2026-11-17T00:00:00Z',
  approvedAt: status === 'draft' ? null : '2026-11-17T01:00:00Z',
  completedAt: status === 'received' ? '2026-11-17T03:00:00Z' : null,
  cancelledAt: status === 'cancelled' ? '2026-11-17T03:00:00Z' : null,
  lines: [
    {
      id: 'purchase-line-a',
      purchaseOrderId: 'purchase-a',
      skuId: 'sku-a',
      locationId: null,
      quantity: 5,
      unitCost: 250000,
      receivedQuantity: 0,
      outstandingQuantity: 5,
      pendingReceiptQuantity: 0,
    },
  ],
  receiptDocumentIds: [],
})
export function resetInventoryMocks() {
  vi.mocked(inventoryService.load).mockResolvedValue(snapshot())
  vi.mocked(inventoryService.checkSession).mockRejectedValue(
    new InventoryApiError(401, 'UNAUTHENTICATED', 'Cần đăng nhập'),
  )
  vi.mocked(inventoryService.login).mockResolvedValue(undefined)
  vi.mocked(inventoryService.register).mockResolvedValue(undefined)
  vi.mocked(inventoryService.logout).mockResolvedValue(undefined)
  vi.mocked(inventoryService.command).mockResolvedValue(snapshot())
  vi.mocked(inventoryService.warrantyAging).mockResolvedValue({
    items: [],
    summary: {
      expiredLotCount: 0,
      criticalLotCount: 0,
      warningLotCount: 0,
      expiredUnits: 0,
      criticalUnits: 0,
      warningUnits: 0,
      badgeCount: 0,
    },
  })
}
export function cleanupInventoryPage() {
  cleanup()
  vi.resetAllMocks()
}
export { screen, waitFor, within, userEvent, vi, inventoryService, InventoryApiError }
