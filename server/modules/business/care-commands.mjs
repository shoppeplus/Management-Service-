import { allowed, text, fail, slaHours, ticketTransitions } from './helpers.mjs'

export function createCareCommands({
  requirePermission,
  get,
  newId,
  stamp,
  customerById,
  requireOrder,
  requireTicketScope,
  agentExists,
  now,
  runTransaction,
  operationsSnapshot,
}) {
  const createTicket = async (actor, input) => {
    await requirePermission(actor, 'care.manage')
    allowed(input, [
      'customerId',
      'orderId',
      'conversationId',
      'subject',
      'description',
      'category',
      'priority',
      'assigneeId',
    ])
    const customerId = text(input.customerId, 'ID khách hàng', 1, 200)
    await customerById(actor, customerId)
    const orderId =
      input.orderId === undefined || input.orderId === null || input.orderId === ''
        ? null
        : text(input.orderId, 'ID đơn hàng', 1, 200)
    const conversationId = input.conversationId ?? null
    if (
      orderId &&
      (await requireOrder(actor, text(orderId, 'ID đơn hàng', 1, 200))).customer_id !== customerId
    )
      fail(422, 'INVALID_INPUT', 'Đơn hàng không thuộc khách hàng được chọn.')
    if (
      conversationId &&
      !(await get(
        'SELECT id FROM conversations WHERE tenant_id=? AND id=? AND customer_id=?',
        actor.tenantId,
        text(conversationId, 'ID hội thoại', 1, 200),
        customerId,
      ))
    )
      fail(422, 'INVALID_INPUT', 'Hội thoại không thuộc khách hàng được chọn.')
    if (!['delivery', 'return', 'payment', 'product', 'other'].includes(input.category))
      fail(422, 'INVALID_INPUT', 'Danh mục yêu cầu chăm sóc không hợp lệ.')
    if (!Object.hasOwn(slaHours, input.priority))
      fail(422, 'INVALID_INPUT', 'Mức ưu tiên không hợp lệ.')
    const assigneeId = input.assigneeId ?? null
    if (assigneeId !== null && typeof assigneeId !== 'string')
      fail(422, 'INVALID_INPUT', 'Nhân viên được giao không hợp lệ.')
    if (!(await agentExists(actor.tenantId, assigneeId)))
      fail(422, 'INVALID_INPUT', 'Nhân viên không hoạt động hoặc không thuộc doanh nghiệp.')
    const id = newId()
    const createdAt = stamp()
    const dueAt = new Date(now().getTime() + slaHours[input.priority] * 3600000).toISOString()
    await runTransaction(async (tx) => {
      const maxRow = await tx.get(
        'SELECT MAX(CAST(substr(number,4) AS INTEGER)) AS max FROM tickets WHERE tenant_id=?',
        actor.tenantId,
      )
      const ticketNumber = `CS-${(maxRow.max ?? 1000) + 1}`
      await tx.run(
        `INSERT INTO tickets(
          id,tenant_id,number,customer_id,sales_order_id,conversation_id,subject,description,
          category,status,priority,assignee_id,due_at,created_at,updated_at
        ) VALUES(?,?,?,?,?,?,?, ?,?,'open',?,?,?, ?,?)`,
        id,
        actor.tenantId,
        ticketNumber,
        customerId,
        orderId,
        conversationId,
        text(input.subject, 'Tiêu đề', 3, 200),
        text(input.description, 'Mô tả', 3, 5000),
        input.category,
        input.priority,
        assigneeId,
        dueAt,
        createdAt,
        createdAt,
      )
      await tx.audit(actor, 'ticket.created', id, { description: `Tiếp nhận ${ticketNumber}.` })
    }, actor.tenantId)
    return operationsSnapshot(actor)
  }
  const updateTicket = async (actor, ticketId, patch) => {
    await requirePermission(actor, 'care.manage')
    allowed(patch, ['status', 'priority', 'assigneeId', 'resolution', 'dueAt'])
    const current = await get(
      'SELECT * FROM tickets WHERE tenant_id=? AND id=?',
      actor.tenantId,
      ticketId,
    )
    if (!current) fail(404, 'NOT_FOUND', 'Không tìm thấy yêu cầu chăm sóc.')
    await requireTicketScope(actor, current)
    const nextStatus = patch.status ?? current.status
    if (
      patch.status !== undefined &&
      patch.status !== current.status &&
      !ticketTransitions[current.status]?.includes(patch.status)
    )
      fail(409, 'INVALID_TRANSITION', 'Không thể chuyển trạng thái yêu cầu theo thứ tự này.')
    const priority = patch.priority ?? current.priority
    if (!Object.hasOwn(slaHours, priority)) fail(422, 'INVALID_INPUT', 'Mức ưu tiên không hợp lệ.')
    const assigneeId = patch.assigneeId === undefined ? current.assignee_id : patch.assigneeId
    if (!(await agentExists(actor.tenantId, assigneeId)))
      fail(422, 'INVALID_INPUT', 'Nhân viên không hoạt động hoặc không thuộc doanh nghiệp.')
    const resolution =
      patch.resolution === undefined
        ? current.resolution
        : text(patch.resolution, 'Kết quả xử lý', 0, 5000)
    if (['resolved', 'closed'].includes(nextStatus) && resolution.length < 3)
      fail(422, 'INVALID_INPUT', 'Nhập kết quả xử lý trước khi đóng yêu cầu.')
    const dueAt =
      patch.dueAt === undefined
        ? current.due_at
        : Number.isFinite(Date.parse(patch.dueAt))
          ? new Date(patch.dueAt).toISOString()
          : fail(422, 'INVALID_INPUT', 'Hạn xử lý không hợp lệ.')
    await runTransaction(async (tx) => {
      await tx.run(
        'UPDATE tickets SET status=?,priority=?,assignee_id=?,resolution=?,due_at=?,updated_at=?,resolved_at=? WHERE tenant_id=? AND id=?',
        nextStatus,
        priority,
        assigneeId,
        resolution,
        dueAt,
        stamp(),
        ['resolved', 'closed'].includes(nextStatus) ? (current.resolved_at ?? stamp()) : null,
        actor.tenantId,
        ticketId,
      )
      await tx.audit(actor, 'ticket.updated', ticketId, {
        description: 'Cập nhật yêu cầu chăm sóc.',
      })
    }, actor.tenantId)
    return operationsSnapshot(actor)
  }
  const addTicketComment = async (actor, ticketId, input) => {
    await requirePermission(actor, 'care.manage')
    allowed(input, ['text'])
    const ticket = await get(
      'SELECT * FROM tickets WHERE tenant_id=? AND id=?',
      actor.tenantId,
      ticketId,
    )
    if (!ticket) fail(404, 'NOT_FOUND', 'Không tìm thấy yêu cầu chăm sóc.')
    await requireTicketScope(actor, ticket)
    const id = newId()
    const timestamp = stamp()
    await runTransaction(async (tx) => {
      await tx.run(
        'INSERT INTO ticket_comments(id,tenant_id,ticket_id,author_id,text,created_at) VALUES(?,?,?,?,?,?)',
        id,
        actor.tenantId,
        ticketId,
        actor.userId,
        text(input.text, 'Ghi chú', 1, 5000),
        timestamp,
      )
      await tx.run(
        'UPDATE tickets SET updated_at=? WHERE tenant_id=? AND id=?',
        timestamp,
        actor.tenantId,
        ticketId,
      )
      await tx.audit(actor, 'ticket.comment.created', id, {
        description: 'Thêm ghi chú nội bộ.',
      })
    }, actor.tenantId)
    return operationsSnapshot(actor)
  }
  return { createTicket, updateTicket, addTicketComment }
}
