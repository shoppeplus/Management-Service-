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
import { LEADER_PLANS_ENABLED } from '../../lib/featureFlags'

export const TASK_SCOPE_MODULES = new Set([
  'Dashboard',
  'Inbox',
  'Inventory',
  'Products',
  'Team & Jobs',
  ...(LEADER_PLANS_ENABLED ? ['Leader Plans'] : []),
  'Admin',
])

export const TASK_SCOPE_ADMIN_LINKS = new Set([
  '/admin/work',
  '/admin/team',
  '/admin/channels',
  '/admin/employees',
  ...(LEADER_PLANS_ENABLED ? ['/admin/leader-plans'] : []),
])

export const MODULE_MANAGED_ITEMS: Record<string, [string[], string[]]> = {
  Dashboard: [
    [
      'KPI doanh thu & đơn hàng',
      'Thống kê theo danh mục sản phẩm',
      'Việc cần xử lý theo tài khoản',
    ],
    ['Revenue & order KPIs', 'Category performance breakdown', 'Account-scoped action items'],
  ],
  Inbox: [
    ['Hộp thư TikTok Shop', 'Lọc theo danh mục sản phẩm', 'Chuyển đổi đa tài khoản TikTok Shop'],
    ['TikTok Shop inbox', 'Filter by product category', 'Multi-shop TikTok switching'],
  ],
  CRM: [
    ['Hồ sơ khách hàng 360°', 'Phân hạng thành viên', 'Lịch sử tương tác đa kênh'],
    ['Customer 360° profiles', 'Membership tiers', 'Cross-channel interaction history'],
  ],
  'Customer Care': [
    ['Phiếu hỗ trợ & SLA', 'Lịch hẹn chăm sóc sau bán', 'Xử lý khiếu nại đơn hàng'],
    ['Support tickets & SLA', 'Post-sale care follow-ups', 'Order issue resolution'],
  ],
  Orders: [
    ['Máy trạng thái đơn hàng (FSM)', 'Lên đơn & giữ tồn kho', 'Đối soát thanh toán COD'],
    [
      'Order state machine (FSM)',
      'Order creation & stock reservation',
      'COD payment reconciliation',
    ],
  ],
  Logistics: [
    ['Kết nối vận chuyển GHTK', 'Tính phí & đẩy mã vận đơn', 'Theo dõi hành trình giao nhận'],
    ['GHTK carrier integration', 'Shipping fee & waybill creation', 'Real-time delivery tracking'],
  ],
  Products: [
    ['Cây danh mục sản phẩm', 'Phân loại sản phẩm con', 'Phạm vi sản phẩm theo tài khoản'],
    ['Product category tree', 'Sub-product classification', 'Account-scoped products'],
  ],
  Inventory: [
    ['Sổ cái xuất nhập tồn (Ledger)', 'Đơn mua hàng (PO)', 'Cảnh báo định mức tồn kho'],
    ['Immutable inventory ledger', 'Purchase orders (PO)', 'Low-stock threshold alerts'],
  ],
  'Market Intelligence': [
    ['Xu hướng sản phẩm AI', 'Phân tích nhu cầu thị trường', 'Gợi ý nhập hàng'],
    ['AI product trends', 'Market demand analysis', 'Restock recommendations'],
  ],
  Reports: [
    ['Báo cáo doanh số đa kênh', 'Hiệu suất xử lý nhân sự', 'Phễu chuyển đổi đơn hàng'],
    ['Omnichannel sales reports', 'Team performance metrics', 'Order conversion funnel'],
  ],
  Accounting: [
    ['Sổ cái kế toán nội bộ', 'Duyệt chi đơn nhập hàng', 'Đối soát công nợ'],
    ['Internal accounting ledger', 'Purchase order approval', 'Balance reconciliation'],
  ],
  'Team & Jobs': [
    [
      'Phân nhóm Leader (F1) – Member (F2)',
      'Phạm vi danh mục sản phẩm',
      'Giao & báo cáo tiến độ công việc',
    ],
    [
      'Leader (F1) – Member (F2) hierarchy',
      'Product category scopes',
      'Job assignment & reporting',
    ],
  ],
  'Leader Plans': [
    ['Lập kế hoạch tuần / tháng', 'Gắn công việc thực tế', 'Theo dõi tiến độ nhóm'],
    ['Weekly / monthly plans', 'Link actual work jobs', 'Track team progress'],
  ],
  Admin: [
    ['Quản lý tài khoản F0 / F1 / F2', 'Giao việc cho F1 / F2', 'Cấu hình TikTok Shop'],
    [
      'F0 / F1 / F2 account hierarchy',
      'Assign tasks to F1 / F2',
      'TikTok Shop integration settings',
    ],
  ],
}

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
