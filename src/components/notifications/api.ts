import { z } from 'zod'
import { categories, feedSchema, type Change, type Feed, type Notice } from './model'

const base =
  (import.meta.env.VITE_INVENTORY_API_BASE_URL || '').replace(/\/$/, '') + '/api/v1/notifications'
async function request(path: string, method = 'GET', body?: unknown): Promise<unknown> {
  const response = await fetch(base + path, {
    method,
    credentials: 'include',
    cache: 'no-store',
    signal: AbortSignal.timeout(15000),
    headers:
      body === undefined
        ? { Accept: 'application/json' }
        : { Accept: 'application/json', 'Content-Type': 'application/json' },
    body: body === undefined ? undefined : JSON.stringify(body),
  })
  if (!response.ok) throw new Error(String(response.status))
  return response.json()
}
export const liveApi = {
  async load() {
    return feedSchema.parse(await request('?limit=30'))
  },
  async change(action: Change) {
    if (action.kind === 'preference') {
      const preferences = { [action.category]: action.enabled }
      z.object({ preferences: feedSchema.shape.preferences }).parse(
        await request('/preferences', 'PUT', { preferences }),
      )
      return
    }
    const result =
      action.kind === 'all'
        ? await request('/read-all', 'POST', {})
        : action.kind === 'hideAll'
          ? await request('/hide-all', 'POST', {})
          : await request(
              '/' + encodeURIComponent(action.id) + '/' + action.kind,
              'PATCH',
              action.kind === 'hide' ? {} : { isRead: action.isRead },
            )
    z.object({ ok: z.literal(true) }).parse(result)
  },
}

export const demoNoticeKey = 'smartsales.notifications.demo.v1'
const demoState = z.object({
  preferences: feedSchema.shape.preferences,
  readById: z.record(z.string(), z.boolean()),
})

export function createDemoApi() {
  let preferences = Object.fromEntries(categories.map((key) => [key, true])) as Feed['preferences']
  const ago = (minutes: number) => new Date(Date.now() - minutes * 60000).toISOString()
  let rows: Notice[] = [
    {
      id: '1',
      title: 'Kho tháng 12.xlsx',
      body: 'Lô nhập Excel đang chờ duyệt.',
      bodyEn: 'Excel import awaiting review.',
      category: 'import_approval',
      priority: 'important',
      isRead: false,
      createdAt: ago(2),
      targetUrl: '/inventory/stock',
    },
    {
      id: '2',
      title: 'DEMO-001',
      body: 'Sắp hết hàng, còn 2 sản phẩm có thể bán.',
      bodyEn: 'Low stock, 2 units available.',
      category: 'inventory_alert',
      priority: 'important',
      isRead: false,
      createdAt: ago(15),
      targetUrl: '/inventory/stock',
    },
    {
      id: '3',
      title: 'SO-1024',
      body: 'Đơn hàng mới được tạo.',
      bodyEn: 'New order created.',
      category: 'order_new',
      priority: 'normal',
      isRead: false,
      createdAt: ago(40),
      targetUrl: '/orders',
    },
    {
      id: '4',
      title: 'Ommi-X',
      body: 'Bạn có tin nhắn mới từ Facebook.',
      bodyEn: 'New Facebook message assigned to you.',
      entityType: 'watch.messenger',
      category: 'inbox_message',
      priority: 'normal',
      isRead: true,
      createdAt: ago(75),
      targetUrl: '/inbox',
    },
    {
      id: '5',
      title: 'Kiểm đếm cuối ngày',
      body: 'Bạn được giao công việc mới.',
      bodyEn: 'New task assigned to you.',
      category: 'team_task',
      priority: 'normal',
      isRead: true,
      createdAt: ago(125),
      targetUrl: '/team-jobs',
    },
  ]
  try {
    const raw = window.sessionStorage.getItem(demoNoticeKey)
    if (raw) {
      const saved = demoState.parse(JSON.parse(raw))
      preferences = saved.preferences
      rows = rows
        .filter(({ id }) => Object.hasOwn(saved.readById, id))
        .map((row) => ({ ...row, isRead: saved.readById[row.id] }))
    }
  } catch {
    // Private browsing or invalid cached demo state. Keep the built-in examples.
  }
  return {
    async load() {
      const items = rows.filter((row) => preferences[row.category])
      return {
        items,
        unreadCount: items.filter((row) => !row.isRead).length,
        preferences: { ...preferences },
      }
    },
    async change(action: Change) {
      let nextRows = rows
      let nextPreferences = preferences
      if (action.kind === 'preference')
        nextPreferences = { ...preferences, [action.category]: action.enabled }
      else if (action.kind === 'hide') nextRows = rows.filter((row) => row.id !== action.id)
      else if (action.kind === 'hideAll') nextRows = []
      else
        nextRows = rows.map((row) =>
          action.kind === 'all' || row.id === action.id
            ? { ...row, isRead: action.kind === 'all' || action.isRead }
            : row,
        )
      window.sessionStorage.setItem(
        demoNoticeKey,
        JSON.stringify({
          preferences: nextPreferences,
          readById: Object.fromEntries(nextRows.map((row) => [row.id, row.isRead])),
        }),
      )
      preferences = nextPreferences
      rows = nextRows
    },
  }
}
