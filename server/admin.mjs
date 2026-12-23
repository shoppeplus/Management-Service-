import { z } from 'zod'
import { randomUUID } from 'node:crypto'
import { resolve } from 'node:path'
import { openDatabaseAsync } from './database.mjs'
import { hashToken } from './http.mjs'

// Explicit provisioning only. Never creates demo records or default credentials.
const operation = process.argv[2]
const token = process.env.INVENTORY_BOOTSTRAP_TOKEN
if (
  !['create-tenant', 'create-user', 'disable-user', 'issue-token', 'revoke-token'].includes(
    operation,
  )
)
  throw new Error(
    'Dùng: create-tenant <tên> | create-user <tenantId> <tên> <role> | disable-user <tenantId> <userId> | issue-token <tenantId> <userId> | revoke-token <tenantId>. Token qua INVENTORY_BOOTSTRAP_TOKEN.',
  )
if (operation !== 'disable-user' && (!token || token.length < 32 || token.length > 512))
  throw new Error(
    'INVENTORY_BOOTSTRAP_TOKEN cần 32–512 ký tự; không đặt token trong tham số dòng lệnh hoặc VITE_*.',
  )
const id = z.string().trim().min(1).max(200)
const scope = ['disable-user', 'issue-token', 'revoke-token'].includes(operation)
  ? (operation === 'revoke-token' ? z.tuple([id]) : z.tuple([id, id])).safeParse(
      process.argv.slice(3),
    )
  : null
if (scope && !scope.success) throw new Error('Cần tenantId và đúng số tham số cho thao tác.')
const db = await openDatabaseAsync(resolve(process.env.INVENTORY_DB_PATH || 'var/inventory.sqlite'))
try {
  if (operation === 'disable-user') {
    const [tenantId, userId] = scope.data
    await db.transaction(async (tx) => {
      const disabled = await tx
        .prepare('UPDATE users SET active=0 WHERE tenant_id=? AND id=?')
        .run(tenantId, userId)
      if (!disabled.changes) throw new Error('Không tìm thấy người dùng thuộc doanh nghiệp.')
      await tx
        .prepare('DELETE FROM access_tokens WHERE tenant_id=? AND user_id=?')
        .run(tenantId, userId)
    })
    console.log('Đã vô hiệu hóa người dùng và thu hồi các phiên/token của họ.')
  } else if (operation === 'revoke-token') {
    const revoked = await db
      .prepare('DELETE FROM access_tokens WHERE tenant_id=? AND token_hash=?')
      .run(scope.data[0], hashToken(token))
    if (!revoked.changes) throw new Error('Không tìm thấy token thuộc doanh nghiệp.')
    console.log('Đã thu hồi token được chỉ định; các phiên đã cấp cần thu hồi riêng nếu có.')
  } else {
    const result = await db.transaction(async (tx) => {
      const stamp = new Date().toISOString()
      let userId
      let tenantId
      if (operation === 'create-tenant') {
        const name = process.argv.slice(3).join(' ').trim()
        if (name.length < 2 || name.length > 200)
          throw new Error('Tên doanh nghiệp cần 2–200 ký tự.')
        tenantId = randomUUID()
        userId = randomUUID()
        await tx
          .prepare('INSERT INTO tenants(id,name,config_json,created_at) VALUES(?,?,?,?)')
          .run(tenantId, name, '{}', stamp)
        await tx
          .prepare('INSERT INTO users(id,tenant_id,name,role,active) VALUES(?,?,?,?,1)')
          .run(userId, tenantId, 'Quản trị kho', 'owner')
      } else if (operation === 'create-user') {
        tenantId = process.argv[3]
        const name = process.argv[4]?.trim()
        const role = process.argv[5]
        if (
          !name ||
          name.length > 200 ||
          ![
            'owner',
            'admin',
            'manager',
            'accountant',
            'staff',
            'receiver',
            'issuer',
            'counter',
            'approver',
            'viewer',
          ].includes(role)
        )
          throw new Error(
            'Cần tenantId, tên 1–200 ký tự, role hợp lệ: owner/admin/manager/accountant/staff/receiver/issuer/counter/approver/viewer.',
          )
        if (!(await tx.prepare('SELECT id FROM tenants WHERE id=?').get(tenantId)))
          throw new Error('Không tìm thấy doanh nghiệp.')
        userId = randomUUID()
        await tx
          .prepare('INSERT INTO users(id,tenant_id,name,role,active) VALUES(?,?,?,?,1)')
          .run(userId, tenantId, name, role)
      } else {
        tenantId = scope.data[0]
        userId = scope.data[1]
        const user = await tx
          .prepare('SELECT id FROM users WHERE tenant_id=? AND id=? AND active=1')
          .get(tenantId, userId)
        if (!user) throw new Error('Không tìm thấy người dùng đang hoạt động.')
      }
      await tx
        .prepare(
          'INSERT INTO access_tokens(token_hash,user_id,tenant_id,expires_at,created_at) VALUES(?,?,?,?,?)',
        )
        .run(
          hashToken(token),
          userId,
          tenantId,
          new Date(Date.now() + 30 * 86400000).toISOString(),
          stamp,
        )
      return { tenantId, userId, tokenExpiresInDays: 30 }
    })
    console.log(JSON.stringify(result, null, 2))
  }
} finally {
  await db.close()
}
