import { z } from 'zod'
import { DomainError } from '../../database.mjs'

const fail = (status, code, message) => {
  throw new DomainError(status, code, message)
}

const controls = (value) =>
  Array.from(value).some((character) => {
    const code = character.charCodeAt(0)
    return code < 32 && ![9, 10, 13].includes(code)
  })

const text = (min, max, message) =>
  z
    .string()
    .refine((value) => value.trim().length >= min && value.length <= max && !controls(value), {
      message,
    })
    .transform((value) => value.trim())

const tagList = z
  .array(text(1, 40, 'Nhãn không hợp lệ.'))
  .max(10)
  .superRefine((tags, context) => {
    if (new Set(tags.map((tag) => tag.toLowerCase())).size !== tags.length)
      context.addIssue({ code: 'custom', message: 'Nhãn không được trùng.' })
  })

const dateText = z.string().refine((value) => Number.isFinite(Date.parse(value)), {
  message: 'Thời gian không hợp lệ.',
})

const customerFields = {
  name: text(2, 200, 'Họ tên phải có từ 2 đến 200 ký tự.'),
  phone: text(0, 30, 'Số điện thoại không hợp lệ.'),
  email: text(0, 200, 'Email không hợp lệ.').refine(
    (value) => !value || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value),
    { message: 'Địa chỉ email không hợp lệ.' },
  ),
  company: text(0, 200, 'Tên công ty không hợp lệ.'),
  membership: z.enum(['Standard', 'Silver', 'Gold', 'Platinum']),
  location: text(0, 200, 'Địa chỉ không hợp lệ.'),
}

export const customerInputSchema = z
  .object({
    name: customerFields.name,
    phone: customerFields.phone.optional().default(''),
    email: customerFields.email.optional().default(''),
    company: customerFields.company.optional().default(''),
    membership: customerFields.membership.optional().default('Standard'),
    location: customerFields.location.optional().default(''),
  })
  .strict()

export const customerPatchSchema = z.object(customerFields).partial().strict()

export const conversationPatchSchema = z
  .object({
    status: z.enum(['open', 'pending', 'resolved', 'closed']).optional(),
    priority: z.enum(['low', 'normal', 'high', 'urgent']).optional(),
    assigneeId: z.string().max(200).nullable().optional(),
    teamId: z.string().max(200).nullable().optional(),
    unread: z.number().int().min(0).max(1000000).optional(),
    tags: tagList.optional(),
    dueAt: dateText.optional(),
  })
  .strict()

export const messageInputSchema = z
  .object({
    type: z.enum(['outgoing', 'note']),
    text: text(1, 10000, 'Nội dung tin nhắn không hợp lệ.'),
    attachments: z.array(z.unknown()).optional(),
  })
  .strict()
  .superRefine((message, context) => {
    if (message.type === 'outgoing' && message.text.length > 4096)
      context.addIssue({
        code: 'custom',
        path: ['text'],
        message: 'Nội dung tin nhắn vượt giới hạn của kênh.',
      })
  })

export const connectionSyncSchema = z
  .object({
    requestId: text(1, 100, 'Mã yêu cầu đồng bộ không hợp lệ.').optional(),
  })
  .strict()

export const customerProfilePatchSchema = z
  .object({
    status: z.enum(['lead', 'active', 'inactive']).optional(),
    ownerId: z.string().max(200).nullable().optional(),
    source: z
      .enum([
        'shopee',
        'lazada',
        'tiktok',
        'zalo',
        'whatsapp',
        'instagram',
        'messenger',
        'livechat',
        'email',
        'referral',
        'manual',
      ])
      .optional(),
    tags: tagList.optional(),
  })
  .strict()

export const customerNoteSchema = z
  .object({
    text: text(1, 5000, 'Ghi chú không hợp lệ.'),
  })
  .strict()

export const customerPotentialSchema = z
  .object({
    potentialStatus: z.enum(['unrated', 'potential', 'non_potential']),
  })
  .strict()

export const customerClassificationSettingsSchema = z
  .object({
    newCustomerWindowDays: z.number().int().min(1).max(365),
  })
  .strict()

const orderItemSchema = z
  .object({
    productId: text(1, 200, 'SKU không hợp lệ.'),
    quantity: z.number().int().min(1).max(999),
  })
  .strict()

export const createOrderSchema = z
  .object({
    customerId: text(1, 200, 'ID khách hàng không hợp lệ.'),
    conversationId: z.string().max(200).nullable().optional(),
    sourceShopId: z.string().max(200).nullable().optional(),
    clientRequestId: text(1, 100, 'Mã yêu cầu không hợp lệ.').optional(),
    items: z.array(orderItemSchema).min(1).max(50),
    discount: z.number().int().nonnegative().safe(),
    shippingFee: z.number().int().nonnegative().safe(),
    paymentMethod: z.enum(['cod', 'bank_transfer']),
    shippingAddress: text(5, 500, 'Địa chỉ giao hàng không hợp lệ.'),
    recipientName: text(2, 200, 'Tên người nhận không hợp lệ.'),
    recipientPhone: z
      .string()
      .refine(
        (value) => /^\+?[\d\s().-]{8,24}$/.test(value) && value.replace(/\D/g, '').length >= 8,
        { message: 'Số điện thoại người nhận không hợp lệ.' },
      ),
    note: text(0, 5000, 'Ghi chú không hợp lệ.').optional(),
    warehouseId: text(1, 200, 'Kho xuất không hợp lệ.'),
  })
  .strict()

export const orderStatusSchema = z
  .object({
    status: z.enum([
      'draft',
      'confirmed',
      'packing',
      'shipped',
      'delivered',
      'cancelled',
      'returned',
    ]),
  })
  .strict()

export const paymentStatusSchema = z
  .object({
    status: z.enum(['paid', 'refunded']),
  })
  .strict()

export const createShipmentSchema = z
  .object({
    orderId: text(1, 200, 'ID đơn hàng không hợp lệ.'),
    carrierId: text(1, 100, 'Hãng vận chuyển không hợp lệ.'),
  })
  .strict()

export const shipmentEventSchema = z
  .object({
    status: z.enum(['in_transit', 'delivered', 'exception', 'returned', 'cancelled']),
    description: text(1, 2000, 'Diễn giải không hợp lệ.').optional(),
    actualDeliveredAt: z
      .string({ message: 'Ngày giao thực tế không hợp lệ.' })
      .max(30, 'Ngày giao thực tế không hợp lệ.')
      .nullable()
      .optional(),
  })
  .strict()

export const createTicketSchema = z
  .object({
    customerId: text(1, 200, 'ID khách hàng không hợp lệ.'),
    orderId: z.string().max(200).nullable().optional(),
    conversationId: z.string().max(200).nullable().optional(),
    subject: text(3, 200, 'Tiêu đề yêu cầu không hợp lệ.'),
    description: text(3, 5000, 'Mô tả yêu cầu không hợp lệ.'),
    category: z.enum(['delivery', 'return', 'payment', 'product', 'other']),
    priority: z.enum(['urgent', 'high', 'normal', 'low']),
    assigneeId: z.string().max(200).nullable().optional(),
  })
  .strict()

export const ticketPatchSchema = z
  .object({
    status: z.enum(['open', 'in_progress', 'waiting', 'resolved', 'closed']).optional(),
    priority: z.enum(['urgent', 'high', 'normal', 'low']).optional(),
    assigneeId: z.string().max(200).nullable().optional(),
    resolution: text(0, 5000, 'Kết quả xử lý không hợp lệ.').optional(),
    dueAt: dateText.optional(),
  })
  .strict()

export const ticketNoteSchema = z
  .object({
    text: text(1, 5000, 'Nội dung ghi chú không được trống.'),
  })
  .strict()

export function parseBusinessPayload(schema, payload) {
  const result = schema.safeParse(payload)
  if (!result.success) {
    const issue = result.error.issues[0]
    const code = result.error.issues.some((item) => item.code === 'unrecognized_keys')
      ? 'INVALID_FIELDS'
      : 'INVALID_INPUT'
    fail(400, code, issue?.message || 'Dữ liệu nghiệp vụ không hợp lệ.')
  }
  return result.data
}
