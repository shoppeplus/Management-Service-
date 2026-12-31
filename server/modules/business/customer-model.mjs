import {
  classifyCustomerTenure,
  DEFAULT_NEW_CUSTOMER_WINDOW_DAYS,
  MAX_NEW_CUSTOMER_WINDOW_DAYS,
  MIN_NEW_CUSTOMER_WINDOW_DAYS,
} from '../../lib/customer-classification.mjs'
import { fail, object, allowed, text, emailAddress, normalizePhone } from './helpers.mjs'

export function createCustomerModel({ get, stamp }) {
  const customerById = async (actor, id) => {
    const row = await get('SELECT * FROM customers WHERE tenant_id=? AND id=?', actor.tenantId, id)
    if (!row) fail(404, 'NOT_FOUND', 'Không tìm thấy khách hàng.')
    return row
  }
  const tenantClassificationSettings = async (tenantId) => {
    const tenant = await get('SELECT config_json FROM tenants WHERE id=?', tenantId)
    if (!tenant) fail(404, 'TENANT_NOT_FOUND', 'Không tìm thấy doanh nghiệp.')
    let config
    try {
      config = JSON.parse(tenant.config_json)
    } catch {
      fail(500, 'INVALID_TENANT_CONFIG', 'Cấu hình doanh nghiệp không hợp lệ.')
    }
    if (!object(config)) fail(500, 'INVALID_TENANT_CONFIG', 'Cấu hình doanh nghiệp không hợp lệ.')
    const newCustomerWindowDays = config.newCustomerWindowDays ?? DEFAULT_NEW_CUSTOMER_WINDOW_DAYS
    if (
      !Number.isSafeInteger(newCustomerWindowDays) ||
      newCustomerWindowDays < MIN_NEW_CUSTOMER_WINDOW_DAYS ||
      newCustomerWindowDays > MAX_NEW_CUSTOMER_WINDOW_DAYS
    )
      fail(500, 'INVALID_TENANT_CONFIG', 'Ngưỡng khách mới trong cấu hình không hợp lệ.')
    return { config, newCustomerWindowDays }
  }
  const customerClassificationView = (profile, newCustomerWindowDays, nowIso = stamp()) => {
    if (!profile) fail(500, 'CUSTOMER_PROFILE_NOT_FOUND', 'Thiếu hồ sơ phân loại khách hàng.')
    const { tenure, daysSinceFirstInbound } = classifyCustomerTenure(
      profile.first_inbound_at,
      nowIso,
      newCustomerWindowDays,
    )
    return {
      firstInboundAt: profile.first_inbound_at,
      tenure,
      daysSinceFirstInbound,
      potentialStatus: profile.potential_status,
      potentialUpdatedBy: profile.potential_updated_by,
      potentialUpdatedAt: profile.potential_updated_at,
    }
  }
  const customerView = async (row, profileInput, windowDaysInput, nowIso = stamp()) => {
    const profile =
      profileInput !== undefined
        ? profileInput
        : await get(
            'SELECT first_inbound_at,potential_status,potential_updated_by,potential_updated_at FROM customer_profiles WHERE tenant_id=? AND customer_id=?',
            row.tenant_id,
            row.id,
          )
    const newCustomerWindowDays =
      windowDaysInput !== undefined
        ? windowDaysInput
        : (await tenantClassificationSettings(row.tenant_id)).newCustomerWindowDays
    return {
      id: row.id,
      name: row.name,
      phone: row.phone,
      email: row.email,
      company: row.company,
      membership: row.membership,
      location: row.location,
      avatarColor: row.avatar_color,
      ...(row.avatar_url ? { avatarUrl: row.avatar_url } : {}),
      ...customerClassificationView(profile, newCustomerWindowDays, nowIso),
    }
  }
  const customerInput = (input) => {
    allowed(input, ['name', 'phone', 'email', 'company', 'membership', 'location'])
    const name = text(input.name, 'Họ tên', 2, 200)
    const phone = text(input.phone, 'Số điện thoại', 0, 24)
    if (phone && (!/^\+?[\d\s().-]{8,24}$/.test(phone) || phone.replace(/\D/g, '').length < 8))
      fail(422, 'INVALID_INPUT', 'Số điện thoại không hợp lệ.')
    const email = emailAddress(input.email)
    const company = text(input.company, 'Doanh nghiệp', 0, 200)
    const location = text(input.location, 'Khu vực', 0, 200)
    const membership = input.membership ?? 'Standard'
    if (!['Standard', 'Silver', 'Gold', 'Platinum'].includes(membership))
      fail(422, 'INVALID_INPUT', 'Hạng thành viên không hợp lệ.')
    return {
      name,
      phone,
      email,
      company,
      location,
      membership,
      phoneNormalized: normalizePhone(phone),
    }
  }
  const assertCustomerUnique = async (tenantId, input, exceptId = '') => {
    if (
      input.email &&
      (await get(
        'SELECT id FROM customers WHERE tenant_id=? AND LOWER(email)=LOWER(?) AND id<>?',
        tenantId,
        input.email,
        exceptId,
      ))
    )
      fail(409, 'EMAIL_IN_USE', 'Khách hàng có email này đã tồn tại.')
    if (
      input.phoneNormalized &&
      (await get(
        'SELECT id FROM customers WHERE tenant_id=? AND phone_normalized=? AND id<>?',
        tenantId,
        input.phoneNormalized,
        exceptId,
      ))
    )
      fail(409, 'PHONE_IN_USE', 'Khách hàng có số điện thoại này đã tồn tại.')
  }
  return {
    tenantClassificationSettings,
    customerView,
    customerClassificationView,
    customerInput,
    assertCustomerUnique,
    customerById,
  }
}
