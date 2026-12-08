import {
  BarChart3,
  ChartColumn,
  ClipboardList,
  Headphones,
  Link2,
  ListChecks,
  ShoppingBag,
  TrendingUp,
  UsersRound,
} from 'lucide-react'
import type { LucideIcon } from 'lucide-react'
import { APP_MODE } from '../../services/inboxService'

export const ADMIN_NAV_LINKS: { path: string; label: [string, string]; icon: LucideIcon }[] = [
  { path: '/admin', label: ['Tổng quan quản trị', 'Admin overview'], icon: BarChart3 },
  {
    path: '/admin/employees',
    label: ['Tổng quan nhân viên', 'Employee overview'],
    icon: ChartColumn,
  },
  {
    path: '/admin/leader-plans',
    label: ['Báo cáo kế hoạch Leader', 'Leader plan reports'],
    icon: ListChecks,
  },
  { path: '/admin/sales', label: ['Báo cáo bán hàng', 'Sales reports'], icon: ShoppingBag },
  {
    path: '/admin/care',
    label: ['Tin nhắn & chăm sóc', 'Messages & care'],
    icon: Headphones,
  },
  {
    path: '/admin/work',
    label: ['Công việc & nhân sự', 'Work & staffing'],
    icon: ClipboardList,
  },
  {
    path: '/market-intelligence',
    label: ['Phân tích thị trường', 'Market intelligence'],
    icon: TrendingUp,
  },
  ...(APP_MODE === 'live'
    ? [
        {
          path: '/admin/team',
          label: ['Tài khoản & phân quyền', 'Accounts & permissions'] as [string, string],
          icon: UsersRound,
        },
        {
          path: '/admin/channels',
          label: ['Kênh & phân bổ', 'Channels & assignments'] as [string, string],
          icon: Link2,
        },
      ]
    : []),
]
