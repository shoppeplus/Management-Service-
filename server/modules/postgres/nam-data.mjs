import { randomUUID } from 'node:crypto'
import { Client } from 'pg'
import { z } from 'zod'
import { openDatabase } from '../../database.mjs'
import { createAsyncDatabase } from '../../lib/async-database.mjs'
import { createAccounts } from '../accounts/service.mjs'
import { createInventory } from '../inventory/service.mjs'
import { seedLarge } from './large-seed.mjs'
import { migrate } from './migrate.mjs'
import { postgresOptions } from './service.mjs'

const email = 'nam@staging.example.test'
export function stagingConfig(env) {
  const url = env.SMARTSALES_STAGING_URL
  if (!url) throw new Error('Cần SMARTSALES_STAGING_URL khi dùng --connect.')
  postgresOptions(url)
  const target = new URL(url)
  if (
    target.pathname !== '/smartsales_staging' ||
    target.hash ||
    !target.username ||
    !target.password
  )
    throw new Error('Cần database smartsales_staging và tài khoản PostgreSQL riêng.')
  const secret = z
    .string()
    .min(12)
    .max(128)
    .regex(/^\S+$/)
    .safeParse(env.SMARTSALES_STAGING_PASSWORD)
  if (!secret.success)
    throw new Error('Cần mật khẩu đăng nhập thử 12–128 ký tự, không có khoảng trắng.')
  return { url, password: secret.data }
}

async function sample(db, login) {
  const accounts = createAccounts(db)
  const { actor } = await accounts.register({
    ...login,
    name: 'Nam',
    companyName: 'SmartSales Staging',
  })
  const inventory = createInventory(db)
  const asyncDb = createAsyncDatabase(db)
  const warehouseId = (await inventory.snapshot(actor)).warehouses[0].id
  const command = async (action, input) =>
    (await inventory.executeInTransaction(actor, action, input)).id
  await asyncDb.transaction(async () => {
    const lines = []
    for (const [i, name] of ['Camera', 'Cảm biến', 'Đèn LED', 'Công tắc', 'Ổ cắm'].entries()) {
      const unitCost = 100000 + i * 50000
      const skuId = await command('sku.create', {
        sku: 'TEST-0' + (i + 1),
        name,
        price: unitCost * 2,
        cost: unitCost,
      })
      lines.push({ skuId, quantity: 50, unitCost })
    }
    const receipt = await command('document.create', { type: 'receipt', warehouseId, lines })
    await command('document.approve', { id: receipt })
    await command('document.post', { id: receipt })
    for (const [i, line] of lines.entries()) {
      const id = await command('salesOrder.create', {
        warehouseId,
        customerReference: 'KH-00' + (i + 1),
        lines: [{ skuId: line.skuId, quantity: 3 }],
      })
      if (i > 0) await command('salesOrder.confirm', { id })
      if (i > 1) await command('salesOrder.fulfill', { id })
      if (i === 4) {
        const { id: lineId } = await asyncDb
          .prepare('SELECT id FROM sales_order_lines WHERE tenant_id=? AND sales_order_id=?')
          .get(actor.tenantId, id)
        await command('salesOrder.return', {
          id,
          reason: 'Khách trả một sản phẩm',
          lines: [{ lineId, quantity: 1 }],
        })
      }
    }
  })
  return actor.tenantId
}

// Never reset a shared database. Initial import and all migrations commit together.
export async function prepareData({ url, password = randomUUID() + 'Aa1!', large = false }) {
  const { connectionString, tls } = postgresOptions(url)
  const client = new Client({
    connectionString,
    ssl: tls ? { rejectUnauthorized: true } : false,
    connectionTimeoutMillis: 8000,
  })
  const login = { email, password }
  try {
    await client.connect()
    const {
      rows: [info],
    } = await client.query(`SELECT current_database() AS db,
      current_setting('server_version_num')::int AS version,
      to_regclass('schema_migrations') IS NOT NULL AND
      to_regclass('inventory_skus') IS NOT NULL AND
      to_regclass('sales_order_lines') IS NOT NULL AS initialized,
      EXISTS (SELECT 1 FROM pg_tables WHERE schemaname=current_schema()) AS occupied`)
    if (info.db !== decodeURIComponent(new URL(url).pathname.slice(1)) || info.version < 170000)
      throw new Error('Kiểm tra lại tên database và phiên bản PostgreSQL (cần 17 trở lên).')
    if (info.initialized && !large) return login
    if (info.occupied) throw new Error('Schema không trống. Đã dừng trước khi nhập dữ liệu.')
    process.env.NODE_ENV = 'test'
    process.env.ALLOW_PUBLIC_REGISTRATION = 'true'
    const db = openDatabase()
    try {
      if (large) return (await seedLarge(client, db, () => 'read')).users[0]
      const tenantId = await sample(db, login)
      await migrate(client, { source: db, tenantIds: [tenantId] })
      return login
    } finally {
      db.close()
    }
  } finally {
    await client.end()
  }
}
