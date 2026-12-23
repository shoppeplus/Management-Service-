// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, expect, it, vi } from 'vitest'
import { OperationsContext } from '../../lib/operationsContext'
import { createDemoInboxService } from '../../services/inboxService'
import { createDemoOperationsService } from '../operations/service'
import OrdersPage from './OrdersPage'

vi.mock('../../services/inboxService', async (original) => ({
  ...(await original<typeof import('../../services/inboxService')>()),
  APP_MODE: 'live',
}))
const load = vi.fn()
vi.mock('../inventory/service', () => ({ workspaceService: { load: () => load() } }))
afterEach(cleanup)

it('offers packing only for a linked reserved order without a shipment', async () => {
  const inboxService = createDemoInboxService({})
  const inbox = await inboxService.load()
  const service = createDemoOperationsService({ inboxService })
  const data = await service.load()
  data.shipments = []
  data.orders = [{ ...data.orders[0], status: 'confirmed' }]
  const order = data.orders[0]
  const change = vi.spyOn(service, 'changeOrderStatus').mockResolvedValue(data)
  load.mockResolvedValue({
    tenant: { config: {} },
    permissions: ['orders.manage', 'salesOrder.fulfill'],
    warehouses: [],
    salesOrders: [order.id, 'warehouse-only'].map((id) => ({
      id,
      number: id,
      customerReference: 'QA',
      reference: '',
      createdAt: order.createdAt,
      status: 'confirmed',
      lines: [],
    })),
  })
  render(
    <MemoryRouter>
      <OperationsContext.Provider
        value={{
          inbox,
          data,
          service,
          busy: false,
          run: (action) => action(),
          notify: vi.fn(),
          saveCustomer: vi.fn(),
          refresh: vi.fn(),
        }}
      >
        <OrdersPage />
      </OperationsContext.Provider>
    </MemoryRouter>,
  )
  await screen.findByText('warehouse-only')
  fireEvent.click(screen.getByRole('button', { name: 'Đóng gói' }))
  await waitFor(() => expect(change).toHaveBeenCalledWith(order.id, 'packing'))
  expect(change).toHaveBeenCalledTimes(1)
})
