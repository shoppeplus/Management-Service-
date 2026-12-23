// @vitest-environment jsdom
import { expect, it, vi } from 'vitest'
import { fireEvent, render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { OperationsContext } from '../../lib/operationsContext'
import { createDemoInboxService } from '../../services/inboxService'
import { createDemoOperationsService } from '../operations/service'
import CarePage from './CarePage'

it('restores the care list after clearing a search with no results', async () => {
  const inboxService = createDemoInboxService({})
  const inbox = await inboxService.load()
  const service = createDemoOperationsService({ inboxService })
  const data = await service.load()
  const actions = { run: vi.fn(), notify: vi.fn(), saveCustomer: vi.fn(), refresh: vi.fn() }
  render(
    <MemoryRouter>
      <OperationsContext.Provider value={{ inbox, data, service, busy: false, ...actions }}>
        <CarePage />
      </OperationsContext.Provider>
    </MemoryRouter>,
  )
  const search = screen.getByPlaceholderText('Tìm mã, nội dung, khách hàng…')
  const number = data.tickets[0].number
  expect(screen.getAllByText(number).length).toBeGreaterThan(0)
  fireEvent.change(search, { target: { value: '___no_match___' } })
  expect(screen.getByText('Không tìm thấy yêu cầu hỗ trợ')).toBeTruthy()
  fireEvent.change(search, { target: { value: '' } })
  expect(screen.getAllByText(number).length).toBeGreaterThan(0)
})
