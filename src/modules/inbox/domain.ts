export interface QuickReplyTemplate {
  id: string
  title: string
  text: string
  englishTitle: string
  englishText: string
}

export const QUICK_TAGS = [
  'Chuỗi 1',
  'Chuỗi 2',
  'Chuỗi 3',
  'Chưa mua',
  'Ngắt chuỗi',
  'Spam',
  'Đã mua',
] as const

export const QUICK_REPLIES: QuickReplyTemplate[] = [
  {
    id: 'welcome',
    title: 'Chào mừng khách hàng',
    text: 'Chào anh/chị! Em là Linh từ SmartSales. Em có thể hỗ trợ mình điều gì hôm nay ạ?',
    englishTitle: 'Welcome a customer',
    englishText: 'Hello! I’m Linh from SmartSales. How can I help you today?',
  },
  {
    id: 'order-status',
    title: 'Kiểm tra đơn hàng',
    text: 'Dạ, anh/chị cho em xin mã đơn hàng hoặc số điện thoại đặt hàng để em kiểm tra và hỗ trợ mình ngay nhé.',
    englishTitle: 'Check an order',
    englishText:
      'Could you share your order number or the phone number used to place the order? I’ll check it for you right away.',
  },
  {
    id: 'acknowledge',
    title: 'Xác nhận tiếp nhận',
    text: 'Em đã tiếp nhận thông tin. Em sẽ phối hợp với bộ phận phụ trách và cập nhật lại cho anh/chị sớm nhất ạ.',
    englishTitle: 'Acknowledge a request',
    englishText:
      'I’ve received your request. I’ll coordinate with the relevant team and update you as soon as possible.',
  },
  {
    id: 'thanks',
    title: 'Cảm ơn khách hàng',
    text: 'Cảm ơn anh/chị đã tin tưởng SmartSales! Nếu cần hỗ trợ thêm, anh/chị cứ nhắn em nhé. Chúc mình một ngày tốt lành ạ.',
    englishTitle: 'Thank a customer',
    englishText:
      'Thank you for choosing SmartSales! Please message us if you need any further help. Have a wonderful day!',
  },
]

export function findSlashReplyRange(value: string, cursor: number) {
  const beforeCursor = value.slice(0, cursor)
  const match = /(^|\s)\/([^\s]*)$/.exec(beforeCursor)
  if (!match) return null
  const start = cursor - match[0].length + match[1].length
  return { start, end: cursor, query: match[2] }
}
