import { TICKET_TRANSITIONS } from '../../lib/operationDomain'
import { assertKeys, cleanText } from './validation'
import { reject } from '../../lib/operationErrors'
import type { OperationsService, Ticket } from './types'
import type { DemoContext } from './demoContext'

const slaHours = { urgent: 2, high: 4, normal: 24, low: 48 }
export function demoTickets({
  id,
  stamp,
  actor,
  now,
  mutate,
  audit,
  requireOrder,
  requireCustomer,
  validateAgent,
  requireTicket,
}: DemoContext): Pick<OperationsService, 'createTicket' | 'updateTicket' | 'addTicketComment'> {
  return {
    createTicket(input) {
      return mutate((data, references) => {
        assertKeys(input, [
          'customerId',
          'orderId',
          'conversationId',
          'subject',
          'description',
          'category',
          'priority',
          'assigneeId',
        ])
        requireCustomer(references, input.customerId)
        validateAgent(references, input.assigneeId)
        if (!Object.hasOwn(slaHours, input.priority))
          reject('Mức ưu tiên không hợp lệ.', 'Invalid priority.')
        if (!['delivery', 'return', 'payment', 'product', 'other'].includes(input.category))
          reject('Danh mục chăm sóc không hợp lệ.', 'Invalid support category.')
        if (
          input.orderId !== null &&
          requireOrder(data, input.orderId).customerId !== input.customerId
        )
          reject(
            'Đơn hàng không thuộc khách hàng được chọn.',
            'The order does not belong to this customer.',
          )
        if (
          input.conversationId !== null &&
          !references.conversations.some(
            (conversation) =>
              conversation.id === input.conversationId &&
              conversation.customerId === input.customerId,
          )
        )
          reject(
            'Hội thoại không thuộc khách hàng được chọn.',
            'The conversation does not belong to this customer.',
          )
        const number =
          Math.max(
            1000,
            ...data.tickets.map((ticket) => Number(ticket.number.replace(/^CS-/, '')) || 0),
          ) + 1
        const ticket: Ticket = {
          id: id('ticket'),
          number: `CS-${number}`,
          customerId: input.customerId,
          orderId: input.orderId,
          conversationId: input.conversationId,
          subject: cleanText(input.subject, 3, 200, 'Tiêu đề / Subject'),
          description: cleanText(input.description, 3, 5000, 'Mô tả / Description'),
          category: input.category,
          status: 'open',
          priority: input.priority,
          assigneeId: input.assigneeId,
          dueAt: new Date(now().getTime() + slaHours[input.priority] * 3600000).toISOString(),
          resolution: '',
          comments: [],
          createdAt: stamp(),
          updatedAt: stamp(),
          resolvedAt: null,
        }
        data.tickets.push(ticket)
        audit(
          data,
          references,
          'ticket',
          ticket.id,
          'ticket.created',
          `Tiếp nhận ${ticket.number}: ${ticket.subject}.`,
        )
      })
    },
    updateTicket(ticketId, patch) {
      return mutate((data, references) => {
        assertKeys(patch, ['status', 'priority', 'assigneeId', 'resolution', 'dueAt'])
        const ticket = requireTicket(data, ticketId)
        if (patch.assigneeId !== undefined) validateAgent(references, patch.assigneeId)
        if (patch.priority !== undefined && !Object.hasOwn(slaHours, patch.priority))
          reject('Mức ưu tiên không hợp lệ.', 'Invalid priority.')
        if (
          patch.status !== undefined &&
          patch.status !== ticket.status &&
          !TICKET_TRANSITIONS[ticket.status]?.includes(patch.status)
        )
          reject(
            'Không thể chuyển trạng thái yêu cầu theo thứ tự này.',
            'This ticket status transition is not allowed.',
          )
        const nextStatus = patch.status ?? ticket.status
        const resolution =
          patch.resolution === undefined
            ? ticket.resolution
            : cleanText(patch.resolution, 0, 5000, 'Kết quả xử lý / Resolution')
        if (['resolved', 'closed'].includes(nextStatus) && resolution.trim().length < 3)
          reject(
            'Nhập kết quả xử lý trước khi giải quyết hoặc đóng yêu cầu.',
            'Enter a resolution before resolving or closing the ticket.',
          )
        if (patch.dueAt !== undefined && !Number.isFinite(Date.parse(patch.dueAt)))
          reject('Hạn xử lý không hợp lệ.', 'Invalid ticket due date.')
        Object.assign(ticket, patch, { resolution, updatedAt: stamp() })
        ticket.resolvedAt = ['resolved', 'closed'].includes(nextStatus)
          ? (ticket.resolvedAt ?? stamp())
          : null
        audit(
          data,
          references,
          'ticket',
          ticket.id,
          'ticket.updated',
          `${ticket.number}: cập nhật phân công, ưu tiên hoặc trạng thái.`,
        )
      })
    },
    addTicketComment(ticketId, text) {
      return mutate((data, references) => {
        const ticket = requireTicket(data, ticketId)
        ticket.comments.push({
          id: id('comment'),
          text: cleanText(text, 1, 5000, 'Ghi chú / Comment'),
          createdAt: stamp(),
          authorId: actor(references),
        })
        ticket.updatedAt = stamp()
        audit(
          data,
          references,
          'ticket',
          ticket.id,
          'ticket.comment.created',
          `${ticket.number}: thêm ghi chú nội bộ.`,
        )
      })
    },
  }
}
