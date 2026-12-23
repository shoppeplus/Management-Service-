import { allowed, fail, priorities, integer, text, json } from './helpers.mjs'

export function createConversationCommands({
  requirePermission,
  get,
  stamp,
  requireConversationScope,
  agentExists,
  teamExists,
  runTransaction,
  inboxSnapshot,
}) {
  const updateConversation = async (actor, id, patch) => {
    allowed(patch, ['status', 'priority', 'assigneeId', 'teamId', 'unread', 'tags', 'dueAt'])
    const tagsOnly =
      Object.keys(patch).length > 0 && Object.keys(patch).every((key) => key === 'tags')
    await requirePermission(
      actor,
      tagsOnly && ['owner', 'admin', 'manager'].includes(actor.role)
        ? 'inbox.read'
        : 'inbox.manage',
    )
    const row = await get(
      'SELECT * FROM conversations WHERE tenant_id=? AND id=?',
      actor.tenantId,
      id,
    )
    if (!row) fail(404, 'NOT_FOUND', 'Không tìm thấy hội thoại.')
    await requireConversationScope(actor, row)
    const values = {}
    if (patch.status !== undefined) {
      if (!['open', 'pending', 'resolved', 'closed'].includes(patch.status))
        fail(422, 'INVALID_INPUT', 'Trạng thái hội thoại không hợp lệ.')
      values.status = patch.status
    }
    if (patch.priority !== undefined) {
      if (!priorities.includes(patch.priority))
        fail(422, 'INVALID_INPUT', 'Mức ưu tiên không hợp lệ.')
      values.priority = patch.priority
    }
    if (patch.assigneeId !== undefined) {
      if (!(await agentExists(actor.tenantId, patch.assigneeId)))
        fail(422, 'INVALID_INPUT', 'Nhân viên không hoạt động hoặc không thuộc doanh nghiệp.')
      values.assignee_id = patch.assigneeId
    }
    if (patch.teamId !== undefined) {
      if (!(await teamExists(actor.tenantId, patch.teamId)))
        fail(422, 'INVALID_INPUT', 'Nhóm không hoạt động hoặc không thuộc doanh nghiệp.')
      values.team_id = patch.teamId
    }
    if (patch.unread !== undefined)
      values.unread = integer(patch.unread, 'Số tin chưa đọc', 0, 1000000)
    if (patch.tags !== undefined) {
      if (!Array.isArray(patch.tags) || patch.tags.length > 10)
        fail(422, 'INVALID_INPUT', 'Mỗi hội thoại có tối đa 10 nhãn.')
      const tags = patch.tags.map((tag) => text(tag, 'Nhãn', 1, 40))
      if (new Set(tags.map((tag) => tag.toLowerCase())).size !== tags.length)
        fail(422, 'INVALID_INPUT', 'Nhãn hội thoại không được trùng.')
      values.tags_json = json(tags, 'Nhãn hội thoại', 5000)
    }
    if (patch.dueAt !== undefined) {
      if (!Number.isFinite(Date.parse(patch.dueAt)))
        fail(422, 'INVALID_INPUT', 'Thời hạn hội thoại không hợp lệ.')
      values.due_at = new Date(patch.dueAt).toISOString()
    }
    if (!Object.keys(values).length) fail(422, 'INVALID_INPUT', 'Chưa có nội dung cập nhật.')
    await runTransaction(async (tx) => {
      const entries = Object.entries(values)
      await tx.run(
        `UPDATE conversations SET ${entries.map(([key]) => `${key}=?`).join(',')},updated_at=?
         WHERE tenant_id=? AND id=?`,
        ...entries.map(([, value]) => value),
        stamp(),
        actor.tenantId,
        id,
      )
      await tx.audit(actor, 'conversation.updated', id, {
        description: 'Cập nhật trạng thái hội thoại.',
      })
    }, actor.tenantId)
    return (await inboxSnapshot(actor, id)).conversations.find(
      (conversation) => conversation.id === id,
    )
  }
  return { updateConversation }
}
