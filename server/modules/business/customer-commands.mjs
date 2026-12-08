import { transaction } from '../../database.mjs'
import { avatarColors, allowed } from './helpers.mjs'

export function createCustomerCommands({
  requirePermission,
  newId,
  stamp,
  run,
  audit,
  get,
  customerInput,
  assertCustomerUnique,
  customerView,
  customerById,
  db,
}) {
  const createCustomer = (actor, input) => {
    requirePermission(actor, 'customers.manage')
    const values = customerInput(input)
    assertCustomerUnique(actor.tenantId, values)
    const id = newId()
    const createdAt = stamp()
    transaction(db, () => {
      run(
        `INSERT INTO customers(
          id,tenant_id,name,phone,phone_normalized,email,company,membership,location,
          avatar_color,created_at,updated_at
        ) VALUES(?,?,?,?,?,?,?,?,?,?,?,?)`,
        id,
        actor.tenantId,
        values.name,
        values.phone,
        values.phoneNormalized,
        values.email,
        values.company,
        values.membership,
        values.location,
        avatarColors[customersCount(actor.tenantId) % avatarColors.length],
        createdAt,
        createdAt,
      )
      run(
        "INSERT INTO customer_profiles(tenant_id,customer_id,status,source,created_at,updated_at) VALUES(?,?,'lead','manual',?,?)",
        actor.tenantId,
        id,
        createdAt,
        createdAt,
      )
      audit(actor, 'customer.created', id, { description: 'Tạo hồ sơ khách hàng.' })
    })
    return customerView(customerById(actor, id))
  }
  const customersCount = (tenantId) =>
    get('SELECT COUNT(*) AS count FROM customers WHERE tenant_id=?', tenantId).count
  const updateCustomer = (actor, id, patch) => {
    requirePermission(actor, 'customers.manage')
    const current = customerById(actor, id)
    allowed(patch, ['name', 'phone', 'email', 'company', 'membership', 'location'])
    const values = customerInput({
      name: patch.name ?? current.name,
      phone: patch.phone ?? current.phone,
      email: patch.email ?? current.email,
      company: patch.company ?? current.company,
      membership: patch.membership ?? current.membership,
      location: patch.location ?? current.location,
    })
    assertCustomerUnique(actor.tenantId, values, id)
    transaction(db, () => {
      run(
        `UPDATE customers SET name=?,phone=?,phone_normalized=?,email=?,company=?,
          membership=?,location=?,updated_at=? WHERE tenant_id=? AND id=?`,
        values.name,
        values.phone,
        values.phoneNormalized,
        values.email,
        values.company,
        values.membership,
        values.location,
        stamp(),
        actor.tenantId,
        id,
      )
      audit(actor, 'customer.updated', id, { description: 'Cập nhật thông tin khách hàng.' })
    })
    return customerView(customerById(actor, id))
  }
  return { createCustomer, updateCustomer }
}
