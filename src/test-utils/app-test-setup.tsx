// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest'
import { afterEach, beforeEach, expect, vi } from 'vitest'
import { cleanup, configure, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import App from '../App'
import { inboxService } from '../services/inboxService'
import { operationsService } from '../modules/operations/service'
import { inventoryService } from '../modules/inventory/service'
import type { InventorySnapshot } from '../modules/inventory/types'
import type { Product } from '../modules/operations/types'
import { inboxAssistantService } from '../modules/inbox/service'
import { createDemoQuotationCatalog } from '../lib/productCategories'
import { quotationCatalogService } from '../services/quotationCatalog'
import { clearDrafts, draftNamespace, readDraft, saveDraft } from '../lib/drafts'

// Node 25 may expose an incomplete native localStorage to jsdom. Install isolated
// browser-compatible stores before the service singleton captures its storage.
configure({ asyncUtilTimeout: 15000 })

beforeEach(async () => {
  window.localStorage.clear()
  window.localStorage.setItem('smartsales.locale', 'en')
  window.sessionStorage.clear()
  Object.defineProperty(window, 'innerWidth', { configurable: true, writable: true, value: 1440 })
  Object.defineProperty(HTMLElement.prototype, 'scrollIntoView', {
    configurable: true,
    value: vi.fn(),
  })
  await inboxService.reset()
  await operationsService.reset()
})

afterEach(() => {
  cleanup()
  vi.restoreAllMocks()
  window.localStorage.clear()
  window.sessionStorage.clear()
})

async function openInbox() {
  const result = render(
    <MemoryRouter initialEntries={['/inbox']}>
      <App />
    </MemoryRouter>,
  )
  await screen.findByRole('main', { name: 'Conversation workspace' }, { timeout: 15000 })
  return { ...result, user: userEvent.setup() }
}

const workspace = () => within(screen.getByRole('main', { name: 'Conversation workspace' }))
const conversations = () => within(screen.getByRole('region', { name: 'Conversations' }))
const details = () => within(screen.getByRole('complementary', { name: 'Customer details' }))
const history = () => within(screen.getByRole('log', { name: 'Message history' }))
const savedConversation = async () =>
  (await inboxService.load()).conversations.find((item) => item.id === 'conv-001')!

const inventorySnapshot = (products: Product[] = []): InventorySnapshot => ({
  tenant: { id: 'tenant-a', name: 'Công ty A', config: {} },
  actor: { userId: 'owner-a', role: 'owner' },
  permissions: ['salesOrder.create'],
  warehouses: [{ id: 'warehouse-a', code: 'MAIN', name: 'Kho chính', address: '', active: true }],
  locations: [
    { id: 'location-a', warehouseId: 'warehouse-a', code: 'DEFAULT', name: 'Vị trí mặc định' },
  ],
  suppliers: [],
  skus: products.map((product) => ({
    id: product.id,
    sku: product.sku,
    name: product.name,
    category: product.category ?? '',
    unit: product.unit ?? 'Cái',
    serialTracked: false,
    reorderPoint: 1,
    maxStock: 20,
    leadTimeDays: 3,
    active: true,
    price: product.price,
    priceKnown: true,
    metadata: {
      imageUrl: product.imageUrl,
      description: product.description,
    },
  })),
  balances: products.map((product) => ({
    warehouseId: 'warehouse-a',
    locationId: 'location-a',
    skuId: product.id,
    onHand: product.stock,
    reserved: 0,
    damaged: 0,
    warranty: 0,
    available: product.stock,
    inventoryValue: 0,
    averageCost: 0,
    updatedAt: '2026-11-17T09:00:00Z',
  })),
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

function messageArticle(text: string) {
  const article = history()
    .getAllByRole('article')
    .find((item) => within(item).queryByText(text))
  expect(article).toBeDefined()
  return within(article!)
}

export const appTest = {
  openInbox,
  workspace,
  conversations,
  details,
  history,
  savedConversation,
  inventorySnapshot,
  messageArticle,
  inboxService,
  operationsService,
  inventoryService,
  inboxAssistantService,
  createDemoQuotationCatalog,
  quotationCatalogService,
  clearDrafts,
  draftNamespace,
  readDraft,
  saveDraft,
}
