// @vitest-environment jsdom
import ShipmentDrawer from './ShipmentDrawer'
import { afterEach, expect, it, vi } from 'vitest'
import { cleanup, waitFor, fireEvent, render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { OperationsContext } from '../../lib/operationsContext'
import { createDemoInboxService } from '../../services/inboxService'
import { createDemoOperationsService } from '../operations/service'
import LogisticsPage from './LogisticsPage'

afterEach(cleanup)
vi.mock('../../services/inboxService', async (original) => ({
  ...(await original<typeof import('../../services/inboxService')>()),
  APP_MODE: 'live',
}))

it('restores the logistics list after clearing a search with no results', async () => {
  const inboxService = createDemoInboxService({})
  const inbox = await inboxService.load()
  const service = createDemoOperationsService({ inboxService })
  const data = await service.load()
  const actions = { run: vi.fn(), notify: vi.fn(), saveCustomer: vi.fn(), refresh: vi.fn() }
  render(
    <MemoryRouter>
      <OperationsContext.Provider value={{ inbox, data, service, busy: false, ...actions }}>
        <LogisticsPage />
      </OperationsContext.Provider>
    </MemoryRouter>,
  )
  const search = screen.getByPlaceholderText('Tìm vận đơn, mã đơn, khách hàng…')
  const number = data.shipments[0].trackingNumber
  expect(screen.getAllByText(number).length).toBeGreaterThan(0)
  fireEvent.change(search, { target: { value: '___no_match___' } })
  expect(screen.getByText('Không có vận đơn phù hợp')).toBeTruthy()
  fireEvent.change(search, { target: { value: '' } })
  expect(screen.getAllByText(number).length).toBeGreaterThan(0)
})

it.each([
  ['ready', 'Hủy phiếu vận chuyển', 'Xác nhận hủy phiếu', 'cancelled'],
  ['in_transit', 'Ghi nhận đã giao', 'Xác nhận đã giao', 'delivered'],
  ['exception', 'Ghi nhận hàng hoàn về', 'Xác nhận hàng hoàn về', 'returned'],
] as const)(
  'confirms live shipment actions from %s without simulation text',
  async (status, label, confirmation, next) => {
    const inboxService = createDemoInboxService({})
    const inbox = await inboxService.load()
    const service = createDemoOperationsService({ inboxService })
    const data = await service.load()
    const selected = { ...data.shipments[0], status }
    const order = data.orders.find((o) => o.id === selected.orderId)!
    const advance = vi.spyOn(service, 'advanceShipment').mockResolvedValue(data)
    const run = async (action: () => Promise<typeof data>) => action()
    render(
      <MemoryRouter>
        <OperationsContext.Provider
          value={{
            inbox,
            data,
            service,
            run,
            busy: false,
            notify: vi.fn(),
            refresh: vi.fn(),
            saveCustomer: vi.fn(),
          }}
        >
          <ShipmentDrawer selected={selected} order={order} />
        </OperationsContext.Provider>
      </MemoryRouter>,
    )
    const click = (name: string) => fireEvent.click(screen.getByRole('button', { name }))
    click(label)
    expect(screen.queryByText('Xác nhận mô phỏng')).toBeNull()
    click('Quay lại')
    expect(advance).not.toHaveBeenCalled()
    click(label)
    if (next === 'returned')
      fireEvent.change(screen.getAllByRole('textbox').at(-1)!, { target: { value: 'Hoàn hàng' } })
    click(confirmation)
    await waitFor(() => expect(advance).toHaveBeenCalledTimes(1))
    expect(advance.mock.calls[0].slice(0, 2)).toEqual([selected.id, next])
  },
)
