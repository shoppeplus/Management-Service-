// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest'
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { MemoryRouter, useLocation } from 'react-router-dom'
import { afterEach, expect, it, vi } from 'vitest'
import { createDemoData } from '../../../data/demo'
import { inboxService } from '../../../services/inboxService'
import InboxPage from './InboxPage'

vi.mock('../../../services/inboxService', async (load) => ({
  ...(await load<typeof import('../../../services/inboxService')>()),
  APP_MODE: 'live',
}))
vi.mock('../../../lib/useCatalogCategoryTree', () => ({
  useCatalogCategoryTree: () => ({ tree: [], loading: false, error: '' }),
}))

Object.defineProperty(HTMLElement.prototype, 'scrollIntoView', {
  configurable: true,
  value: vi.fn(),
})

function CurrentUrl() {
  const { search } = useLocation()
  return <output data-testid="query">{search}</output>
}
function openPage(search = '') {
  return render(
    <MemoryRouter initialEntries={['/inbox' + search]}>
      <CurrentUrl />
      <InboxPage />
    </MemoryRouter>,
  )
}
const query = () => screen.getByTestId('query').textContent
const empty = () => ({ ...createDemoData(), conversations: [], customers: [] })
afterEach(() => {
  cleanup()
  vi.restoreAllMocks()
})

it('does not offer a nonexistent conversation on an empty live account', async () => {
  vi.spyOn(inboxService, 'load').mockResolvedValue(empty())
  openPage()
  await screen.findByText('Sẵn sàng hỗ trợ khách hàng')
  expect(screen.queryByText('Mở hội thoại đầu tiên')).not.toBeInTheDocument()
  expect(query()).toBe('')
})
it('clears a stale deep link and returns mobile to the list without losing other filters', async () => {
  vi.spyOn(inboxService, 'load').mockResolvedValue(empty())
  const { container } = openPage('?channel=livechat&conversation=missing')
  await waitFor(() => expect(query()).toBe('?channel=livechat'))
  expect(container.querySelector('.show-mobile-chat')).toBeNull()
  expect(screen.getByText(/Hội thoại không còn khả dụng/)).toBeVisible()
})
it('preserves a valid link until loading finishes and clears it on Back', async () => {
  const data = createDemoData()
  const id = data.conversations[1].id
  let finish: (value: typeof data) => void = () => undefined
  vi.spyOn(inboxService, 'load').mockReturnValue(
    new Promise((resolve) => {
      finish = resolve
    }),
  )
  const { container } = openPage('?conversation=' + id + '&keep=1')
  expect(query()).toContain(id)
  finish(data)
  const back = await screen.findByLabelText('Quay lại danh sách hội thoại')
  expect(container.querySelector('.show-mobile-chat')).toBeTruthy()
  expect(query()).toContain(id)
  fireEvent.click(back)
  await waitFor(() => expect(query()).toBe('?keep=1'))
  expect(container.querySelector('.show-mobile-chat')).toBeNull()
})
it('keeps the requested conversation on network failure and retries the same link', async () => {
  const data = createDemoData()
  const id = data.conversations[1].id
  vi.spyOn(inboxService, 'load')
    .mockRejectedValueOnce(new Error('Mất mạng'))
    .mockResolvedValue(data)
  openPage('?conversation=' + id)
  fireEvent.click(await screen.findByText('Thử lại'))
  await screen.findByLabelText('Quay lại danh sách hội thoại')
  expect(query()).toContain(id)
})
