import { seeds } from './conversationSeeds'
import type { Conversation, Customer, InboxData, Message } from '../types/inbox'
import {
  classifyCustomerTenure,
  DEFAULT_NEW_CUSTOMER_WINDOW_DAYS,
} from '../lib/customerClassification'

type CustomerSeed = Omit<
  Customer,
  | 'firstInboundAt'
  | 'tenure'
  | 'daysSinceFirstInbound'
  | 'potentialStatus'
  | 'potentialUpdatedBy'
  | 'potentialUpdatedAt'
>

const customers: CustomerSeed[] = [
  {
    id: 'CUS-001',
    name: 'Mai Anh Nguyen',
    phone: '+84 903 456 789',
    email: 'maianh.nguyen@example.com',
    company: 'Mây Studio',
    membership: 'Gold',
    location: 'Quận 3, TP. Hồ Chí Minh',
    avatarColor: '#eadad2',
  },
  {
    id: 'CUS-002',
    name: 'Trần Minh Quân',
    phone: '+84 912 345 678',
    email: 'minhquan@example.com',
    company: 'Quân Coffee',
    membership: 'Silver',
    location: 'Cầu Giấy, Hà Nội',
    avatarColor: '#d7e4df',
  },
  {
    id: 'CUS-003',
    name: 'Lê Ngọc Hà',
    phone: '+84 908 234 567',
    email: 'ngochale@example.com',
    company: 'Hà Concept',
    membership: 'Platinum',
    location: 'Hải Châu, Đà Nẵng',
    avatarColor: '#e3ddf0',
  },
  {
    id: 'CUS-004',
    name: 'Phạm Hoàng Nam',
    phone: '+84 935 678 901',
    email: 'hoangnam@example.com',
    company: 'Nam Living',
    membership: 'Standard',
    location: 'Bình Thạnh, TP. Hồ Chí Minh',
    avatarColor: '#d7e4ef',
  },
  {
    id: 'CUS-005',
    name: 'Đỗ Thu Trang',
    phone: '+84 976 123 456',
    email: 'thutrang@example.com',
    company: 'Trang Boutique',
    membership: 'Gold',
    location: 'Đống Đa, Hà Nội',
    avatarColor: '#efdfcf',
  },
  {
    id: 'CUS-006',
    name: 'Vũ Đức Anh',
    phone: '+84 904 567 123',
    email: 'ducanh@example.com',
    company: 'Anh & Co.',
    membership: 'Silver',
    location: 'Ninh Kiều, Cần Thơ',
    avatarColor: '#dbdfed',
  },
  {
    id: 'CUS-007',
    name: 'Nguyễn Bảo Ngọc',
    phone: '+84 938 765 432',
    email: 'baongoc@example.com',
    company: 'Ngọc Home',
    membership: 'Gold',
    location: 'Thủ Đức, TP. Hồ Chí Minh',
    avatarColor: '#ead9e1',
  },
  {
    id: 'CUS-008',
    name: 'Bùi Hải Đăng',
    phone: '+84 917 654 321',
    email: 'haidang@example.com',
    company: 'Đăng Design',
    membership: 'Standard',
    location: 'Lê Chân, Hải Phòng',
    avatarColor: '#dce7d5',
  },
  {
    id: 'CUS-009',
    name: 'Hoàng Yến Nhi',
    phone: '+84 989 123 765',
    email: 'yennhi@example.com',
    company: 'Nhi Floral',
    membership: 'Platinum',
    location: 'Phú Nhuận, TP. Hồ Chí Minh',
    avatarColor: '#e9e1ca',
  },
  {
    id: 'CUS-010',
    name: 'Trương Gia Huy',
    phone: '+84 906 789 234',
    email: 'giahuy@example.com',
    company: 'Huy Retail',
    membership: 'Silver',
    location: 'Thanh Khê, Đà Nẵng',
    avatarColor: '#d7e7e7',
  },
]

export const demoCustomerIds = customers.map(({ id }) => id)

const at = (time: string, day = '17') => `2026-11-${day}T${time}:00+07:00`
const message = (
  id: string,
  type: Message['type'],
  text: string,
  time: string,
  day = '17',
): Message => ({
  id,
  type,
  text,
  sentAt: at(time, day),
  delivery: type === 'incoming' ? 'delivered' : 'read',
  ...(type !== 'incoming' ? { authorName: 'Linh Nguyen' } : {}),
})

export function createDemoData(): InboxData {
  const isTestEnv = import.meta.env.MODE === 'test' || import.meta.env.VITEST === true
  const demoTikTokPresets: {
    shopId: string
    category: string
    subject: string
    preview: string
  }[] = [
    {
      shopId: 'tiktok-shop-02',
      category: 'Đồ gia dụng',
      subject: 'Tư vấn Bộ bình gốm Nordic & Nến thơm Santal',
      preview: 'Shop kiểm tra giúp mình khi nào nhận được hàng nhé 🌷',
    },
    {
      shopId: 'tiktok-shop-01',
      category: 'Mỹ phẩm',
      subject: 'Chốt đơn Son kem lì Velvet Tint Đỏ Đất & Serum Vitamin C',
      preview:
        'Lấy mình 2 Son kem lì Velvet Tint Đỏ Đất với 1 Serum Vitamin C Brightening 30ml nhé!',
    },
    {
      shopId: 'tiktok-shop-01',
      category: 'Điện tử',
      subject: 'Hỏi tồn kho Tai nghe Bluetooth ANC Pro X',
      preview:
        'Shop ơi mình đặt 1 Tai nghe Bluetooth ANC Pro X và 1 Chuột không dây Ergonomic Silent giao về Quận 7 nhé.',
    },
    {
      shopId: 'tiktok-shop-02',
      category: 'Đồ gia dụng',
      subject: 'Báo giá Máy pha cà phê Espresso Mini & Đèn bàn gốm',
      preview: 'Cho mình đặt 1 Máy pha cà phê Espresso Mini và 2 Cốc gốm màu kem nha shop.',
    },
    {
      shopId: 'tiktok-shop-03',
      category: 'Thời trang',
      subject: 'Tư vấn size Áo Blazer Linen Hàn Quốc & Đầm lụa Midi',
      preview: 'Mình lấy 1 Áo Blazer Linen Hàn Quốc size M và 1 Đầm lụa Midi Dự Tiệc Pearl nhé.',
    },
    {
      shopId: 'tiktok-shop-03',
      category: 'Phụ kiện',
      subject: 'Đặt mua Túi xách da Micro Crossbody & Kính mát UV400',
      preview:
        'Chốt giúp mình 1 Túi xách da Micro Crossbody và 1 Kính mát Polarized UV400 Classic ạ.',
    },
    {
      shopId: 'tiktok-shop-01',
      category: 'Mỹ phẩm',
      subject: 'Kiểm tra ưu đãi Kem chống nắng Tone-up SPF50+',
      preview: 'Mình đặt 3 tuýp Kem chống nắng Tone-up SPF50+ có được miễn ship TikTok không shop?',
    },
    {
      shopId: 'tiktok-shop-02',
      category: 'Đồ gia dụng',
      subject: 'Đặt Nồi chiên không dầu 6.5L SmartAir trên Live TikTok',
      preview:
        'Lên đơn giúp anh 1 Nồi chiên không dầu 6.5L SmartAir và 1 Đèn bàn gốm Bắc Âu Nordic.',
    },
    {
      shopId: 'tiktok-shop-03',
      category: 'Thời trang',
      subject: 'Đổi size Áo sơ mi Oxford Nam Slimfit',
      preview: 'Mình muốn lấy thêm 2 Áo sơ mi Oxford Nam Slimfit màu trắng size L nhé.',
    },
    {
      shopId: 'tiktok-shop-01',
      category: 'Điện tử',
      subject: 'Combo Pin sạc dự phòng MagSafe 10000mAh',
      preview: 'Shop ship hỏa tốc giúp mình 2 Pin sạc dự phòng MagSafe 10000mAh qua Cầu Giấy nhé.',
    },
    {
      shopId: 'tiktok-shop-02',
      category: 'Đồ gia dụng',
      subject: 'Khách sỉ hỏi Bộ bình gốm Nordic & Cốc gốm màu kem',
      preview: 'Em gửi chị báo giá 5 Bộ bình gốm Nordic và 10 Cốc gốm màu kem để tham khảo.',
    },
    {
      shopId: 'tiktok-shop-01',
      category: 'Mỹ phẩm',
      subject: 'Hỗ trợ đổi màu Son kem lì Velvet Tint Đỏ Đất',
      preview: 'Chị gửi thêm giúp em mã đơn TikTok Shop và ảnh tem sản phẩm nhé.',
    },
    {
      shopId: 'tiktok-shop-03',
      category: 'Phụ kiện',
      subject: 'Xác nhận đã nhận đơn Túi xách da Micro Crossbody',
      preview: 'Túi xách da Micro Crossbody rất đẹp, cảm ơn shop nhiều!',
    },
  ]
  const conversations: Conversation[] = seeds.map((seed, index) => {
    const id = `conv-${String(index + 1).padStart(3, '0')}`
    const preset = demoTikTokPresets[index % demoTikTokPresets.length]
    const activeChannel = isTestEnv ? seed.channel : 'tiktok'
    const activeSubject = isTestEnv ? seed.subject : preset.subject
    const activePreview = isTestEnv ? seed.preview : preset.preview
    return {
      id,
      customerId: `CUS-${String(seed.customer).padStart(3, '0')}`,
      channel: activeChannel,
      shopId: isTestEnv ? undefined : preset.shopId,
      category: isTestEnv ? undefined : preset.category,
      status: seed.status ?? 'open',
      priority: seed.priority ?? 'normal',
      assigneeId: !isTestEnv
        ? 'agent-linh'
        : seed.assignee === undefined
          ? 'agent-linh'
          : seed.assignee,
      teamId: seed.team === undefined ? 'team-support' : seed.team,
      subject: activeSubject,
      unread: seed.unread ?? 0,
      lastMessageAt: at(seed.time, seed.day),
      dueAt: at('14:00'),
      sourceUrl: activeChannel === 'instagram' ? 'https://www.instagram.com/' : null,
      tags: isTestEnv ? (seed.tags ?? []) : [preset.category, ...(seed.tags ?? [])],
      mentioned: seed.mentioned ?? false,
      bot: seed.bot ?? false,
      messages: [
        message(
          `${id}-m1`,
          'incoming',
          `Chào shop, mình cần hỗ trợ: ${activeSubject.toLowerCase()}.`,
          '09:00',
          seed.day,
        ),
        message(
          `${id}-m2`,
          'outgoing',
          'SmartSales chào bạn! Mình sẽ kiểm tra và hỗ trợ bạn ngay ạ.',
          '09:02',
          seed.day,
        ),
        message(`${id}-m3`, 'incoming', activePreview, seed.time, seed.day),
      ],
    }
  })
  conversations[0].messages = [
    message(
      'conv-001-m1',
      'incoming',
      'Chào shop! Mình đặt bộ bình gốm Nordic hôm qua, mã đơn #SS-2048. Cho mình hỏi đơn đã được giao chưa ạ?',
      '10:28',
    ),
    message(
      'conv-001-m2',
      'outgoing',
      'Chào Mai Anh! Cảm ơn bạn đã liên hệ 🌷\nMình đang kiểm tra đơn #SS-2048 cho bạn nhé.',
      '10:30',
    ),
    message(
      'conv-001-m3',
      'incoming',
      'Mình cần dùng làm quà tặng vào chiều mai. Đây là mẫu mình đã đặt nè.',
      '10:32',
    ),
    {
      ...message('conv-001-m4', 'incoming', '', '10:32'),
      attachments: [
        {
          id: 'att-nordic',
          name: 'bo-binh-gom-nordic.svg',
          type: 'image/svg+xml',
          size: 2048,
          url: '/demo-delivery.svg',
        },
      ],
    },
    message(
      'conv-001-m5',
      'note',
      'Khách hàng Gold · Ưu tiên kiểm tra vận chuyển. Đã nhờ kho xác nhận đóng gói quà.',
      '10:35',
    ),
    message(
      'conv-001-m6',
      'outgoing',
      'Đơn của bạn đã được đóng gói cẩn thận và đang chờ đơn vị vận chuyển lấy hàng. Mình sẽ cập nhật mã vận đơn sớm cho bạn ạ.',
      '10:37',
    ),
    message(
      'conv-001-m7',
      'incoming',
      'Shop kiểm tra giúp mình khi nào nhận được hàng nhé 🌷',
      '10:42',
    ),
  ]
  const newCustomerWindowDays = DEFAULT_NEW_CUSTOMER_WINDOW_DAYS
  const snapshotAt = new Date().toISOString()
  const classifiedCustomers: Customer[] = customers.map((customer) => {
    const firstInboundAt =
      conversations
        .filter((conversation) => conversation.customerId === customer.id)
        .flatMap((conversation) => conversation.messages)
        .filter((item) => item.type === 'incoming')
        .map((item) => item.sentAt)
        .sort((a, b) => Date.parse(a) - Date.parse(b))[0] ?? null
    return {
      ...customer,
      firstInboundAt,
      ...classifyCustomerTenure(firstInboundAt, snapshotAt, newCustomerWindowDays),
      potentialStatus: 'unrated',
      potentialUpdatedBy: null,
      potentialUpdatedAt: null,
    }
  })
  return structuredClone({
    customers: classifiedCustomers,
    conversations,
    newCustomerWindowDays,
    agents: [
      { id: 'agent-linh', name: 'Linh Nguyen', initials: 'LN', color: '#dedcf5' },
      { id: 'agent-minh', name: 'Minh Trần', initials: 'MT', color: '#d8e8df' },
      { id: 'agent-thao', name: 'Thảo Phạm', initials: 'TP', color: '#f0dfd7' },
      { id: 'agent-khoa', name: 'Khoa Lê', initials: 'KL', color: '#dce5f3' },
    ],
    teams: [
      { id: 'team-support', name: 'Customer Support' },
      { id: 'team-sales', name: 'Sales Team' },
      { id: 'team-care', name: 'Customer Success' },
    ],
  })
}
