import type { Channel, ConversationStatus, Priority } from '../types/inbox'
interface ConversationSeed {
  customer: number
  channel: Channel
  subject: string
  preview: string
  time: string
  status?: ConversationStatus
  priority?: Priority
  assignee?: string | null
  team?: string | null
  unread?: number
  tags?: string[]
  mentioned?: boolean
  bot?: boolean
  day?: string
}

export const seeds: ConversationSeed[] = [
  {
    customer: 1,
    channel: 'instagram',
    subject: 'Kiểm tra giao hàng đơn #SS-2048',
    preview: 'Shop kiểm tra giúp mình khi nào nhận được hàng nhé 🌷',
    time: '10:42',
    priority: 'high',
    unread: 2,
    tags: ['Khách hàng thân thiết', 'Giao hàng'],
    mentioned: true,
  },
  {
    customer: 2,
    channel: 'whatsapp',
    subject: 'Tư vấn bộ ly gốm mới',
    preview: 'Bộ ly màu kem còn hàng không bạn?',
    time: '10:38',
    unread: 1,
    tags: ['Tư vấn sản phẩm'],
  },
  {
    customer: 3,
    channel: 'messenger',
    subject: 'Đổi địa chỉ nhận hàng',
    preview: 'Cảm ơn em, chị đã nhận được xác nhận rồi.',
    time: '10:31',
    status: 'pending',
    assignee: 'agent-minh',
    tags: ['Đổi địa chỉ'],
  },
  {
    customer: 4,
    channel: 'livechat',
    subject: 'Hỏi chính sách đổi trả',
    preview: 'Mình muốn đổi sang size lớn hơn ạ.',
    time: '10:24',
    assignee: null,
    team: null,
    unread: 1,
    tags: ['Đổi trả'],
  },
  {
    customer: 5,
    channel: 'email',
    subject: 'Báo giá đơn hàng doanh nghiệp',
    preview: 'Chị gửi danh sách sản phẩm cần báo giá nhé.',
    time: '10:15',
    assignee: 'agent-thao',
    team: 'team-sales',
    priority: 'urgent',
    unread: 1,
    tags: ['B2B', 'Báo giá'],
    mentioned: true,
  },
  {
    customer: 7,
    channel: 'instagram',
    subject: 'Tư vấn quà tặng sinh nhật',
    preview: 'Có thể gói quà và viết thiệp giúp mình không?',
    time: '09:45',
    unread: 1,
    tags: ['Quà tặng'],
  },
  {
    customer: 8,
    channel: 'messenger',
    subject: 'Xác nhận bảo hành sản phẩm',
    preview: 'Dạ em đã kích hoạt bảo hành cho anh.',
    time: '09:32',
    status: 'resolved',
    assignee: 'agent-minh',
    team: 'team-care',
    priority: 'low',
    tags: ['Bảo hành'],
  },
  {
    customer: 9,
    channel: 'whatsapp',
    subject: 'Đơn hàng giao hỏa tốc',
    preview: 'Mình cần nhận trước 16h chiều nay nhé.',
    time: '09:20',
    priority: 'urgent',
    assignee: null,
    unread: 2,
    tags: ['Giao hỏa tốc', 'VIP'],
  },
  {
    customer: 10,
    channel: 'livechat',
    subject: 'Tìm cửa hàng gần nhất',
    preview: 'Cửa hàng ở Nguyễn Văn Linh mở đến mấy giờ?',
    time: '09:05',
    assignee: null,
    bot: true,
    tags: ['Cửa hàng'],
  },
  {
    customer: 2,
    channel: 'email',
    subject: 'Hóa đơn VAT đơn #SS-2012',
    preview: 'Em đã gửi hóa đơn qua email của anh ạ.',
    time: '17:10',
    day: '16',
    status: 'resolved',
    assignee: 'agent-thao',
    team: 'team-sales',
    priority: 'low',
    tags: ['Hóa đơn'],
  },
  {
    customer: 5,
    channel: 'messenger',
    subject: 'Tư vấn chương trình thành viên',
    preview: 'Em gửi chị quyền lợi hạng Gold để tham khảo.',
    time: '15:40',
    day: '16',
    status: 'resolved',
    assignee: 'agent-minh',
    team: 'team-care',
    tags: ['Thành viên'],
  },
  {
    customer: 7,
    channel: 'email',
    subject: 'Theo dõi yêu cầu đổi sản phẩm',
    preview: 'Chị gửi thêm giúp em ảnh tem sản phẩm nhé.',
    time: '14:15',
    day: '16',
    status: 'pending',
    assignee: 'agent-thao',
    team: 'team-care',
    priority: 'high',
    tags: ['Đổi trả'],
  },
  {
    customer: 10,
    channel: 'whatsapp',
    subject: 'Xác nhận đã nhận hàng',
    preview: 'Hàng rất đẹp, cảm ơn shop nhiều!',
    time: '11:30',
    day: '16',
    status: 'closed',
    priority: 'low',
    assignee: 'agent-khoa',
    tags: ['Đã nhận hàng'],
  },
]
