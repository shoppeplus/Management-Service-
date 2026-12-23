import { avatarColors, allowed } from './helpers.mjs'

export function createCustomerCommands({
  requirePermission,
  newId,
  stamp,
  customerInput,
  assertCustomerUnique,
  customerView,
  customerById,
  runTransaction,
}) {
  const createCustomer = async (actor, input) => {
    await requirePermission(actor, 'customers.manage')
    const values = customerInput(input)
    await assertCustomerUnique(actor.tenantId, values)
    const id = newId()
    const createdAt = stamp()
    await runTransaction(async (tx) => {
      const count = (
        await tx.get('SELECT COUNT(*) AS count FROM customers WHERE tenant_id=?', actor.tenantId)
      ).count
      await tx.run(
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
        avatarColors[count % avatarColors.length],
        createdAt,
        createdAt,
      )
      await tx.run(
        "INSERT INTO customer_profiles(tenant_id,customer_id,status,source,created_at,updated_at) VALUES(?,?,'lead','manual',?,?)",
        actor.tenantId,
        id,
        createdAt,
        createdAt,
      )
      await tx.audit(actor, 'customer.created', id, { description: 'Tạo hồ sơ khách hàng.' })
    }, actor.tenantId)
    return customerView(await customerById(actor, id))
  }
  const updateCustomer = async (actor, id, patch) => {
    await requirePermission(actor, 'customers.manage')
    const current = await customerById(actor, id)
    allowed(patch, ['name', 'phone', 'email', 'company', 'membership', 'location'])
    const values = customerInput({
      name: patch.name ?? current.name,
      phone: patch.phone ?? current.phone,
      email: patch.email ?? current.email,
      company: patch.company ?? current.company,
      membership: patch.membership ?? current.membership,
      location: patch.location ?? current.location,
    })
    await assertCustomerUnique(actor.tenantId, values, id)
    await runTransaction(async (tx) => {
      await tx.run(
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
      await tx.audit(actor, 'customer.updated', id, {
        description: 'Cập nhật thông tin khách hàng.',
      })
    }, actor.tenantId)
    return customerView(await customerById(actor, id))
  }
  return { createCustomer, updateCustomer }
}
