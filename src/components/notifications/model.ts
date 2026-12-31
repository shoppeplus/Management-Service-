import { z } from 'zod'
import {
  BellRing,
  Boxes,
  FileSpreadsheet,
  MessagesSquare,
  PackageCheck,
  RadioTower,
  ShieldCheck,
  ShoppingBag,
  UsersRound,
} from 'lucide-react'

export const labels = {
  import_approval: [
    'Duyệt nhập Excel',
    'Excel imports',
    FileSpreadsheet,
    'bg-emerald-50 text-emerald-700',
  ],
  inventory_alert: ['Cảnh báo kho', 'Stock alerts', Boxes, 'bg-amber-50 text-amber-700'],
  warranty_alert: ['Bảo hành', 'Warranty', ShieldCheck, 'bg-blue-50 text-blue-700'],
  channel_sync_error: [
    'Kết nối và đồng bộ',
    'Channels and sync',
    RadioTower,
    'bg-rose-50 text-rose-700',
  ],
  order_urgent: ['Đơn cần xử lý', 'Urgent orders', BellRing, 'bg-rose-50 text-rose-700'],
  order_new: ['Đơn hàng mới', 'New orders', ShoppingBag, 'bg-indigo-50 text-indigo-700'],
  inbox_message: ['Tin nhắn', 'Messages', MessagesSquare, 'bg-sky-50 text-sky-700'],
  inventory_activity: ['Hoạt động kho', 'Stock activity', PackageCheck, 'bg-teal-50 text-teal-700'],
  team_task: ['Công việc nhóm', 'Team tasks', UsersRound, 'bg-purple-50 text-purple-700'],
} as const
export type Category = keyof typeof labels
export const categories = Object.keys(labels) as Category[]
const category = z.enum(categories)
const localPath = z.string().regex(/^\/(?!\/)[^\\\s]*$/)
export const feedSchema = z.object({
  unreadCount: z.int().nonnegative(),
  preferences: z.record(category, z.boolean()),
  items: z.array(
    z.object({
      id: z.string().min(1),
      priority: z.enum(['important', 'normal']),
      category,
      title: z.string(),
      body: z.string(),
      bodyEn: z.string().nullish(),
      thumbnailUrl: z.union([localPath, z.url({ protocol: /^https$/ })]).nullish(),
      targetUrl: localPath.nullish(),
      entityType: z.string().nullish(),
      isRead: z.boolean(),
      createdAt: z.iso.datetime({ offset: true }),
    }),
  ),
})
export type Feed = z.infer<typeof feedSchema>
export type Notice = Feed['items'][number]
export type Change =
  | { kind: 'read'; id: string; isRead: boolean }
  | { kind: 'hide'; id: string }
  | { kind: 'hideAll' }
  | { kind: 'all' }
  | { kind: 'preference'; category: Category; enabled: boolean }

export function relativeTime(created: string, locale: 'vi' | 'en') {
  const seconds = Math.max(0, (Date.now() - Date.parse(created)) / 1000)
  if (seconds < 60) return locale === 'vi' ? 'Vừa xong' : 'Just now'
  const unit = seconds < 3600 ? 'minute' : seconds < 86400 ? 'hour' : 'day'
  const value = Math.floor(seconds / { minute: 60, hour: 3600, day: 86400 }[unit])
  return new Intl.RelativeTimeFormat(locale).format(-value, unit)
}
