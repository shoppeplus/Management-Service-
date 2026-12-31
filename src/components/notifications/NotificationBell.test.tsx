// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest'
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, useLocation } from 'react-router-dom'
import { afterEach, expect, it, vi } from 'vitest'
import { NotificationBell } from './NotificationBell'
import { categories } from './model'
import { createDemoApi, demoNoticeKey } from './api'

afterEach(() => {
  cleanup()
  window.sessionStorage.removeItem(demoNoticeKey)
  vi.useRealTimers()
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})
function Location() {
  return <output>{useLocation().pathname}</output>
}
function show(mode: 'live' | 'demo' = 'demo') {
  render(
    <MemoryRouter>
      <NotificationBell mode={mode} />
      <Location />
      <button>Outside</button>
    </MemoryRouter>,
  )
}
const button = (name: string | RegExp) => screen.getByRole('button', { name })
const prefs = Object.fromEntries(categories.map((key) => [key, true]))
const response = (unreadCount = 0) => Response.json({ items: [], unreadCount, preferences: prefs })

it('keeps read, hidden and muted Demo notifications across page remounts in the same tab', async () => {
  const api = createDemoApi()
  await api.change({ kind: 'hide', id: '2' })
  await api.change({ kind: 'all' })
  await api.change({ kind: 'preference', category: 'order_new', enabled: false })
  const restored = await createDemoApi().load()
  expect(restored.unreadCount).toBe(0)
  expect(restored.items.map(({ id }) => id)).toEqual(['1', '4', '5'])
  expect(restored.preferences.order_new).toBe(false)
})

it('shows the unread badge, two groups, toggles read state, hides rows and marks all read', async () => {
  const user = userEvent.setup()
  show()
  const trigger = await screen.findByRole('button', { name: 'Thông báo, 3 chưa đọc' })
  await user.click(trigger)
  expect(screen.getByRole('heading', { name: 'Quan trọng' })).toBeVisible()
  expect(screen.getByRole('heading', { name: 'Các thông báo khác' })).toBeVisible()
  await user.click(button(/Tùy chọn cho DEMO-001/))
  await user.click(button('Đánh dấu đã đọc'))
  expect(trigger).toHaveAccessibleName('Thông báo, 2 chưa đọc')
  await user.click(button(/Tùy chọn cho DEMO-001/))
  await user.click(button('Đánh dấu chưa đọc'))
  expect(trigger).toHaveAccessibleName('Thông báo, 3 chưa đọc')
  await user.click(button(/Tùy chọn cho DEMO-001/))
  await user.click(button('Ẩn thông báo này'))
  expect(screen.queryByText('DEMO-001')).toBeNull()
  await user.click(button('Đánh dấu tất cả đã đọc'))
  expect(trigger).toHaveAccessibleName('Thông báo')
  expect(button('Đánh dấu tất cả đã đọc')).toBeDisabled()
})
it('mutes one category and re-enables it in settings, closes with Escape or outside click', async () => {
  const user = userEvent.setup()
  show()
  const trigger = await screen.findByRole('button', { name: /3 chưa đọc/ })
  await user.click(trigger)
  await user.click(button(/Tùy chọn cho DEMO-001/))
  await user.click(button('Tắt loại thông báo này'))
  expect(screen.queryByText('DEMO-001')).toBeNull()
  await user.click(button('Cài đặt thông báo'))
  expect(screen.getAllByRole('switch')).toHaveLength(9)
  const toggle = screen.getByRole('switch', { name: 'Cảnh báo kho' })
  expect(toggle).not.toBeChecked()
  await user.click(toggle)
  expect(toggle).toBeChecked()
  await user.click(button('Quay lại'))
  expect(screen.getByText('DEMO-001')).toBeVisible()
  await user.keyboard('{Escape}')
  expect(trigger).toHaveFocus()
  await user.click(trigger)
  await user.click(button('Outside'))
  expect(screen.queryByRole('dialog')).toBeNull()
})
it('opens the target and reads the notification', async () => {
  const user = userEvent.setup()
  show()
  const trigger = await screen.findByRole('button', { name: /3 chưa đọc/ })
  await user.click(trigger)
  await user.click(screen.getByText('SO-1024'))
  expect(await screen.findByText('/orders')).toBeVisible()
  expect(trigger).toHaveAccessibleName('Thông báo, 2 chưa đọc')
  expect(screen.queryByRole('dialog')).toBeNull()
})
it('reports Live errors without demo data, retries, caps counts and shows empty state', async () => {
  const fetcher = vi
    .fn()
    .mockResolvedValueOnce(new Response(null, { status: 502 }))
    .mockResolvedValueOnce(response(120))
  vi.stubGlobal('fetch', fetcher)
  show('live')
  fireEvent.click(button('Thông báo'))
  expect(await screen.findByRole('alert')).toHaveTextContent('Không tải được')
  expect(screen.queryByText('DEMO-001')).toBeNull()
  fireEvent.click(button('Thử lại'))
  expect(await screen.findByText('99+')).toBeVisible()
  expect(screen.getByText('Không có thông báo')).toBeVisible()
  expect(screen.queryByText('Quan trọng')).toBeNull()
  expect(fetcher).toHaveBeenCalledTimes(2)
})
it('only polls visible tabs and cancels the timer on unmount', async () => {
  vi.useFakeTimers()
  const fetcher = vi.fn().mockImplementation(async () => response())
  vi.stubGlobal('fetch', fetcher)
  const hidden = vi.spyOn(document, 'hidden', 'get').mockReturnValue(false)
  await act(async () => show('live'))
  await act(async () => vi.advanceTimersByTimeAsync(60000))
  expect(fetcher).toHaveBeenCalledTimes(2)
  hidden.mockReturnValue(true)
  fireEvent(document, new Event('visibilitychange'))
  await act(async () => vi.advanceTimersByTimeAsync(120000))
  expect(fetcher).toHaveBeenCalledTimes(2)
  hidden.mockReturnValue(false)
  await act(async () => {
    fireEvent(document, new Event('visibilitychange'))
  })
  expect(fetcher).toHaveBeenCalledTimes(3)
  cleanup()
  await vi.advanceTimersByTimeAsync(60000)
  expect(fetcher).toHaveBeenCalledTimes(3)
})
it('refreshes the live badge immediately after syncing messages without waiting for polling', async () => {
  const fetcher = vi.fn().mockResolvedValueOnce(response()).mockResolvedValueOnce(response(1))
  vi.stubGlobal('fetch', fetcher)
  await act(async () => show('live'))
  expect(fetcher).toHaveBeenCalledTimes(1)
  await act(async () => {
    window.dispatchEvent(new Event('ommi:inbox-updated'))
  })
  expect(fetcher).toHaveBeenCalledTimes(2)
  expect(button(/1 chưa đọc/)).toBeVisible()
})

it('sends only the toggled preference in Live mode', async () => {
  const user = userEvent.setup()
  const fetcher = vi
    .fn()
    .mockResolvedValueOnce(response())
    .mockResolvedValueOnce(Response.json({ preferences: { ...prefs, team_task: false } }))
    .mockResolvedValueOnce(
      Response.json({ preferences: { ...prefs, team_task: false }, items: [], unreadCount: 0 }),
    )
  vi.stubGlobal('fetch', fetcher)
  show('live')
  await user.click(button('Thông báo'))
  await user.click(button('Cài đặt thông báo'))
  await user.click(screen.getByRole('switch', { name: 'Công việc nhóm' }))
  await waitFor(() =>
    expect(screen.getByRole('switch', { name: 'Công việc nhóm' })).not.toBeChecked(),
  )
  expect(fetcher.mock.calls[1][1]).toMatchObject({
    method: 'PUT',
    body: JSON.stringify({ preferences: { team_task: false } }),
  })
})

it('animates the bell icon when unread notifications exist and stops while open', async () => {
  const user = userEvent.setup()
  const fetcher = vi.fn().mockResolvedValueOnce(response(0)).mockResolvedValueOnce(response(1))
  vi.stubGlobal('fetch', fetcher)
  await act(async () => show('live'))
  expect(button('Thông báo').querySelector('.nt-bell-ring, .nt-bell-ring-burst')).toBeNull()
  await act(async () => {
    window.dispatchEvent(new Event('ommi:inbox-updated'))
  })
  expect(button(/1 chưa đọc/).querySelector('.nt-bell-ring-burst')).not.toBeNull()
  await user.click(button(/1 chưa đọc/))
  expect(button(/1 chưa đọc/).querySelector('.nt-bell-ring, .nt-bell-ring-burst')).toBeNull()
})

it('deletes a single notification in one click and clears all notifications in Demo mode', async () => {
  const user = userEvent.setup()
  show()
  const trigger = await screen.findByRole('button', { name: 'Thông báo, 3 chưa đọc' })
  await user.click(trigger)
  await user.click(button(/Xóa thông báo DEMO-001/))
  expect(screen.queryByText('DEMO-001')).toBeNull()
  expect(trigger).toHaveAccessibleName('Thông báo, 2 chưa đọc')
  await user.click(button('Xóa tất cả'))
  expect(screen.getByText('Không có thông báo')).toBeVisible()
  expect(trigger).toHaveAccessibleName('Thông báo')
  expect(button('Xóa tất cả')).toBeDisabled()
  expect(button('Đánh dấu tất cả đã đọc')).toBeDisabled()
  const restored = await createDemoApi().load()
  expect(restored.items).toEqual([])
  expect(restored.unreadCount).toBe(0)
})

it('calls POST /hide-all when clearing all notifications in Live mode', async () => {
  const user = userEvent.setup()
  const item = {
    id: 'n-1',
    priority: 'important' as const,
    category: 'inventory_alert' as const,
    title: 'DEMO-003',
    body: 'Đã hết hàng.',
    isRead: false,
    createdAt: new Date().toISOString(),
  }
  const fetcher = vi
    .fn()
    .mockResolvedValueOnce(Response.json({ items: [item], unreadCount: 1, preferences: prefs }))
    .mockResolvedValueOnce(Response.json({ ok: true }))
    .mockResolvedValueOnce(response(0))
  vi.stubGlobal('fetch', fetcher)
  show('live')
  await user.click(await screen.findByRole('button', { name: /1 chưa đọc/ }))
  await user.click(button('Xóa tất cả'))
  await waitFor(() => expect(screen.getByText('Không có thông báo')).toBeVisible())
  expect(fetcher.mock.calls[1][0]).toContain('/api/v1/notifications/hide-all')
  expect(fetcher.mock.calls[1][1]).toMatchObject({ method: 'POST', body: '{}' })
})
