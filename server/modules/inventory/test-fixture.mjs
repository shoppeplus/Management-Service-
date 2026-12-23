import { test as vitestTest } from 'vitest'
import { randomUUID } from 'node:crypto'
import { openDatabase } from '../../database.mjs'
import { createInventory } from './service.mjs'

export const test = (name, work) =>
  vitestTest(name, async () => {
    const cleanup = []
    try {
      await work({ after: (callback) => cleanup.push(callback) })
    } finally {
      for (const callback of cleanup) await callback()
    }
  })

export async function fixture(t, path = ':memory:') {
  const db = openDatabase(path)
  t.after(() => db.close())
  for (const tenantId of ['tenant-a', 'tenant-b']) {
    db.prepare('INSERT INTO tenants(id,name,created_at) VALUES (?,?,?)').run(
      tenantId,
      tenantId,
      new Date().toISOString(),
    )
    for (const role of [
      'owner',
      'manager',
      'accountant',
      'staff',
      'receiver',
      'issuer',
      'counter',
      'approver',
      'viewer',
    ])
      db.prepare('INSERT INTO users(id,tenant_id,name,role) VALUES (?,?,?,?)').run(
        `${tenantId}-${role}`,
        tenantId,
        role,
        role,
      )
  }
  const inventory = createInventory(db)
  const actor = { tenantId: 'tenant-a', userId: 'tenant-a-owner', role: 'owner' }
  const command = (action, input, key = randomUUID(), as = actor) =>
    inventory.command(as, action, input, key)
  const warehouse = (await command('warehouse.create', { code: 'HCM', name: 'Kho Hồ Chí Minh' }))
    .result.id
  const sku = (
    await command('sku.create', {
      sku: 'LUMI-HC',
      name: 'Bộ điều khiển trung tâm Lumi',
      cost: 100,
      reorderPoint: 2,
    })
  ).result.id
  const document = async (type, lines, extra = {}) =>
    (await command('document.create', { type, warehouseId: warehouse, lines, ...extra })).result.id
  const post = async (documentId) => {
    await command('document.approve', { id: documentId })
    return command('document.post', { id: documentId })
  }
  const receipt = async (quantity, unitCost = 100, extra = {}) =>
    post(await document('receipt', [{ skuId: sku, quantity, unitCost, ...extra }]))
  return { db, inventory, actor, command, warehouse, sku, document, post, receipt }
}

export const errorCode = (code) => (error) => error.code === code
