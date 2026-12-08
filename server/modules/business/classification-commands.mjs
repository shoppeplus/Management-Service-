import { transaction } from '../../database.mjs'
import {
  MAX_NEW_CUSTOMER_WINDOW_DAYS,
  MIN_NEW_CUSTOMER_WINDOW_DAYS,
} from '../../lib/customer-classification.mjs'
import { allowed, text, fail, integer, json } from './helpers.mjs'

export function createClassificationCommands({
  requireAnyPermission,
  get,
  getCategoryScope,
  customerIsInScope,
  stamp,
  run,
  audit,
  requirePermission,
  customerById,
  tenantClassificationSettings,
  customerClassificationView,
  db,
}) {
  const updateCustomerPotential = (actor, customerId, input) => {
    requireAnyPermission(actor, ['inbox.message', 'crm.manage'])
    allowed(input, ['potentialStatus'])
    const potentialStatus = text(input.potentialStatus, 'Trạng thái tiềm năng', 1, 32)
    if (!['unrated', 'potential', 'non_potential'].includes(potentialStatus))
      fail(422, 'INVALID_INPUT', 'Trạng thái tiềm năng không hợp lệ.')
    customerById(actor, customerId)
    const profile = get(
      'SELECT * FROM customer_profiles WHERE tenant_id=? AND customer_id=?',
      actor.tenantId,
      customerId,
    )
    if (!profile) fail(500, 'CUSTOMER_PROFILE_NOT_FOUND', 'Thiếu hồ sơ phân loại khách hàng.')
    const scope = getCategoryScope(actor)
    if (!customerIsInScope(actor, profile, scope))
      fail(403, 'FORBIDDEN', 'Khách hàng nằm ngoài phạm vi được phân công.')
    const updatedAt = stamp()
    transaction(db, () => {
      run(
        `UPDATE customer_profiles
         SET potential_status=?,potential_updated_by=?,potential_updated_at=?,updated_at=?
         WHERE tenant_id=? AND customer_id=?`,
        potentialStatus,
        actor.userId,
        updatedAt,
        updatedAt,
        actor.tenantId,
        customerId,
      )
      audit(actor, 'customer.potential.updated', customerId, {
        description: 'Cập nhật đánh giá tiềm năng khách hàng.',
        potentialStatus,
      })
    })
    const { newCustomerWindowDays } = tenantClassificationSettings(actor.tenantId)
    return customerClassificationView(
      get(
        'SELECT first_inbound_at,potential_status,potential_updated_by,potential_updated_at FROM customer_profiles WHERE tenant_id=? AND customer_id=?',
        actor.tenantId,
        customerId,
      ),
      newCustomerWindowDays,
      updatedAt,
    )
  }
  const updateNewCustomerWindowDays = (actor, input) => {
    if (!['owner', 'admin'].includes(actor?.role))
      fail(403, 'FORBIDDEN', 'Chỉ F0 có thể thay đổi ngưỡng phân loại khách mới.')
    requirePermission(actor, 'operations.read')
    allowed(input, ['newCustomerWindowDays'])
    const newCustomerWindowDays = integer(
      input.newCustomerWindowDays,
      'Ngưỡng khách mới',
      MIN_NEW_CUSTOMER_WINDOW_DAYS,
      MAX_NEW_CUSTOMER_WINDOW_DAYS,
    )
    const { config, newCustomerWindowDays: currentWindowDays } = tenantClassificationSettings(
      actor.tenantId,
    )
    if (newCustomerWindowDays === currentWindowDays) return { newCustomerWindowDays }
    config.newCustomerWindowDays = newCustomerWindowDays
    transaction(db, () => {
      run(
        'UPDATE tenants SET config_json=? WHERE id=?',
        json(config, 'Cấu hình doanh nghiệp'),
        actor.tenantId,
      )
      audit(actor, 'tenant.customer_classification_window.updated', actor.tenantId, {
        description: 'Cập nhật ngưỡng phân loại khách hàng mới.',
        newCustomerWindowDays,
      })
    })
    return { newCustomerWindowDays }
  }
  return { updateCustomerPotential, updateNewCustomerWindowDays }
}
