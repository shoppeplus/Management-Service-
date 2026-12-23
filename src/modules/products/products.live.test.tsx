// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest'
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { inventoryService } from '../../services/inventory'
import { afterEach, expect, it, vi } from 'vitest'
import ProductsPage from './ui/ProductsPage'
import { productsService } from './service'
import { createDemoInventorySnapshot } from '../../lib/demoProductCatalog'
import { AppAccessContext } from '../../lib/access'
import { assertInventorySnapshot } from '../../services/inventoryValidation'
vi.mock('../../services/inboxService', () => ({ APP_MODE: 'live' }))
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } })
afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})
it.each([401, 500])('Live báo lỗi HTTP %i rồi tải đúng catalog khi thử lại', async (status) => {
  let recovered = false
  const fetcher = vi.fn(async (url: string) =>
    !recovered
      ? json({ error: { message: 'Lỗi catalog ' + status } }, status)
      : url.endsWith('/categories')
        ? json({
            categories: [
              {
                id: 'root',
                parentId: null,
                name: 'Danh mục máy chủ',
                code: 'SERVER',
                englishName: 'Server',
                active: true,
                sortOrder: 1,
                children: [],
              },
            ],
          })
        : json({ products: [] }),
  )
  vi.stubGlobal('fetch', fetcher)
  render(<ProductsPage />)
  expect(await screen.findByRole('alert')).toHaveTextContent('Lỗi catalog ' + status)
  expect(screen.queryByText('Camera An Ninh AI 4K')).toBeNull()
  recovered = true
  fireEvent.click(screen.getByRole('button', { name: 'Thử lại' }))
  expect(await screen.findByRole('button', { name: /^Danh mục máy chủ/ })).toBeVisible()
  expect(fetcher.mock.calls.map((call) => call[0])).toContain('/api/v1/catalog/products')
})
it('báo lỗi mạng hoặc payload SKU sai mà không đọc fixture', async () => {
  const fetcher = vi
    .fn()
    .mockRejectedValueOnce(new Error('Mất kết nối'))
    .mockResolvedValue(json({ categories: [] }))
  vi.stubGlobal('fetch', fetcher)
  render(
    <AppAccessContext.Provider value={{ role: 'staff', permissions: ['inbox.read'] }}>
      <ProductsPage />
    </AppAccessContext.Provider>,
  )
  expect(await screen.findByRole('alert')).toHaveTextContent('Mất kết nối')
  fetcher.mockImplementation(async (url: string) =>
    json(url.endsWith('categories') ? { categories: [] } : { products: [{ name: 'Sai dữ liệu' }] }),
  )
  fireEvent.click(screen.getByRole('button', { name: 'Thử lại' }))
  expect(await screen.findByText(/Dữ liệu danh mục hoặc SKU/)).toBeVisible()
  expect(screen.queryByRole('table')).toBeNull()
})
it('F2 đọc tồn đã ẩn giá vốn và ghi yêu cầu với cùng Idempotency-Key khi thử lại', async () => {
  const snapshot = createDemoInventorySnapshot()
  snapshot.actor.role = 'staff'
  snapshot.permissions = ['purchaseRequest.create']
  const balances = snapshot.balances.map(({ inventoryValue, averageCost, ...b }) => {
    void inventoryValue
    void averageCost
    return b
  })
  const filtered = { ...snapshot, balances }
  expect(() => assertInventorySnapshot(filtered)).not.toThrow()
  expect(() =>
    assertInventorySnapshot({ ...filtered, balances: [{ ...balances[0], inventoryValue: 'x' }] }),
  ).toThrow()
  const keys: string[] = []
  const fetcher = vi.fn(async (url: string, init?: RequestInit) => {
    if (url.includes('/inventory/snapshot')) return json(filtered)
    expect(url).toMatch(/\/api\/v1\/inventory\/commands$/)
    expect(JSON.parse(String(init?.body))).toMatchObject({
      action: 'purchaseRequest.create',
      input: { lines: [{ skuId: 'PROD-011', requestedQuantity: 41 }] },
    })
    keys.push(new Headers(init?.headers).get('Idempotency-Key') ?? '')
    if (keys.length === 1) throw new Error('timeout')
    return json({ ...filtered, result: { id: 'R', number: 'RR-1' } })
  })
  vi.stubGlobal('fetch', fetcher)
  const stock = await productsService.stock('PROD-011')
  expect(stock[0].available).toBe(38)
  const send = () => productsService.restock(stock[0].warehouseId, 'PROD-011', 41)
  await expect(send()).rejects.toThrow()
  await expect(send()).resolves.toBe('RR-1')
  expect(keys).toHaveLength(2)
  expect(keys[0]).toMatch(/^[a-f0-9-]{36}$/)
  expect(keys[1]).toBe(keys[0])
})

it('restores the Excel trigger after warehouse loading blurs it and Escape closes the wizard', async () => {
  const user = userEvent.setup()
  vi.stubGlobal('fetch', async (url: string) =>
    json(url.endsWith('/categories') ? { categories: [] } : { products: [] }),
  )
  let resolve!: (value: ReturnType<typeof createDemoInventorySnapshot>) => void
  const pending = new Promise<ReturnType<typeof createDemoInventorySnapshot>>((done) => {
    resolve = done
  })
  vi.spyOn(inventoryService, 'load').mockReturnValue(pending)
  render(<ProductsPage />)
  const trigger = screen.getByRole('button', { name: 'Nhập từ Excel' })
  await waitFor(() => expect(trigger).toBeEnabled())
  // Simulate Chrome's focus state after the loading button becomes disabled.
  fireEvent.click(trigger)
  expect(trigger).toBeDisabled()
  expect(document.body).toHaveFocus()
  resolve(createDemoInventorySnapshot())
  await screen.findByRole('dialog')
  await user.tab()
  await user.keyboard('{Escape}')
  expect(screen.queryByRole('dialog')).toBeNull()
  expect(trigger).toHaveFocus()
})

it('accepts inventory audit events without an entity target', () => {
  const snapshot = createDemoInventorySnapshot()
  const auditEvents = [
    {
      id: 'inventory-export',
      actorId: snapshot.actor.userId,
      action: 'inventory.export',
      entityId: null,
      createdAt: new Date().toISOString(),
    },
  ]
  expect(() => assertInventorySnapshot({ ...snapshot, auditEvents })).not.toThrow()
})
