import { transaction } from '../../database.mjs'
import { allowed, fail, channelIds, text, json } from './helpers.mjs'

export function createProfileCommands({
  requirePermission,
  get,
  getCategoryScope,
  customerIsInScope,
  canAssignToUser,
  run,
  stamp,
  audit,
  newId,
  customerById,
  agentExists,
  db,
  operationsSnapshot,
}) {
  const updateCustomerProfile = (actor, customerId, patch) => {
    requirePermission(actor, 'crm.manage')
    customerById(actor, customerId)
    allowed(patch, ['status', 'ownerId', 'source', 'tags'])
    const current = get(
      'SELECT * FROM customer_profiles WHERE tenant_id=? AND customer_id=?',
      actor.tenantId,
      customerId,
    )
    if (!current) fail(404, 'NOT_FOUND', 'Không tìm thấy hồ sơ CRM.')
    const scope = getCategoryScope(actor)
    if (!customerIsInScope(actor, current, scope))
      fail(403, 'FORBIDDEN', 'Khách hàng nằm ngoài phạm vi được phân công.')
    const values = {}
    if (patch.status !== undefined) {
      if (!['lead', 'active', 'inactive'].includes(patch.status))
        fail(422, 'INVALID_INPUT', 'Trạng thái hồ sơ khách hàng không hợp lệ.')
      values.status = patch.status
    }
    if (patch.ownerId !== undefined) {
      if (!agentExists(actor.tenantId, patch.ownerId))
        fail(422, 'INVALID_INPUT', 'Nhân viên không hoạt động hoặc không thuộc doanh nghiệp.')
      if (!canAssignToUser(scope, patch.ownerId))
        fail(403, 'FORBIDDEN', 'Người phụ trách nằm ngoài phạm vi được phân công.')
      values.owner_id = patch.ownerId
    }
    if (patch.source !== undefined) {
      if (![...channelIds, 'referral', 'manual'].includes(patch.source))
        fail(422, 'INVALID_INPUT', 'Nguồn khách hàng không hợp lệ.')
      values.source = patch.source
    }
    if (patch.tags !== undefined) {
      if (!Array.isArray(patch.tags) || patch.tags.length > 10)
        fail(422, 'INVALID_INPUT', 'Mỗi hồ sơ có tối đa 10 nhãn.')
      const tags = patch.tags.map((tag) => text(tag, 'Nhãn', 1, 40))
      if (new Set(tags.map((tag) => tag.toLowerCase())).size !== tags.length)
        fail(422, 'INVALID_INPUT', 'Nhãn khách hàng không được trùng.')
      values.tags_json = json(tags, 'Nhãn khách hàng', 5000)
    }
    if (!Object.keys(values).length) fail(422, 'INVALID_INPUT', 'Chưa có nội dung cập nhật.')
    transaction(db, () => {
      const entries = Object.entries(values)
      run(
        `UPDATE customer_profiles SET ${entries.map(([key]) => `${key}=?`).join(',')},updated_at=?
         WHERE tenant_id=? AND customer_id=?`,
        ...entries.map(([, value]) => value),
        stamp(),
        actor.tenantId,
        customerId,
      )
      audit(actor, 'customer.profile.updated', customerId, {
        description: 'Cập nhật phân loại và người phụ trách khách hàng.',
      })
    })
    return operationsSnapshot(actor)
  }
  const addCustomerNote = (actor, customerId, input) => {
    requirePermission(actor, 'crm.manage')
    customerById(actor, customerId)
    allowed(input, ['text'])
    const id = newId()
    transaction(db, () => {
      run(
        'INSERT INTO customer_notes(id,tenant_id,customer_id,author_id,text,created_at) VALUES(?,?,?,?,?,?)',
        id,
        actor.tenantId,
        customerId,
        actor.userId,
        text(input.text, 'Ghi chú', 1, 5000),
        stamp(),
      )
      run(
        'UPDATE customer_profiles SET updated_at=? WHERE tenant_id=? AND customer_id=?',
        stamp(),
        actor.tenantId,
        customerId,
      )
      audit(actor, 'customer.note.created', id, {
        description: 'Thêm ghi chú chăm sóc khách hàng.',
      })
    })
    return operationsSnapshot(actor)
  }
  return { updateCustomerProfile, addCustomerNote }
}
