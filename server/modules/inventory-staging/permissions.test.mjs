import { expect } from 'vitest'
import { fixture, test } from '../inventory/test-fixture.mjs'
import { createInventoryExportService } from '../inventory-export/service.mjs'
import { createInventoryStaging } from './service.mjs'

async function setup(t) {
  const { db, actor, inventory, warehouse } = await fixture(t)
  const admin = { ...actor, role: 'admin', userId: 'tenant-a-admin' }
  db.prepare("INSERT INTO users(id,tenant_id,name,role) VALUES(?,?,'Admin','admin')").run(
    admin.userId,
    actor.tenantId,
  )
  const staging = createInventoryStaging(db, inventory)
  const batch = await staging.createBatch(actor, {
    warehouseId: warehouse,
    fileName: 'review.xlsx',
    importMode: 'opening_stock',
    rows: [{ sku: 'CONTROL', name: 'Sample', category: 'Điện tử', quantity: 1, cost: 50 }],
  })
  const deny = (permission) =>
    db
      .prepare(
        'INSERT INTO user_permission_overrides(tenant_id,user_id,permission,granted,updated_by,updated_at) VALUES(?,?,?,0,?,?)',
      )
      .run(admin.tenantId, admin.userId, permission, actor.userId, new Date().toISOString())
  return { db, actor, inventory, admin, staging, batch, deny }
}

for (const permission of ['document.approve', 'document.post', 'document.create', 'sku.create']) {
  test('does not re-grant a denied ' + permission + ' during a batch', async (t) => {
    const { db, actor, inventory, admin, staging, batch, deny } = await setup(t)
    deny(permission)
    const before = await inventory.snapshot(actor)
    await expect(staging.approveBatch(admin, batch.id, 'blocked-approval')).rejects.toMatchObject({
      code: 'FORBIDDEN',
    })
    if (permission === 'document.approve' || permission === 'document.post')
      await expect(
        staging.rejectBatch(admin, batch.id, { reason: 'blocked action' }),
      ).rejects.toMatchObject({ code: 'FORBIDDEN' })
    const after = await inventory.snapshot(actor)
    expect(after.ledger).toEqual(before.ledger)
    expect(after.balances).toEqual(before.balances)
    expect(after.skus).toEqual(before.skus)
    expect((await staging.getBatch(actor, batch.id)).status).toBe('pending_review')
    expect(
      db
        .prepare('SELECT key FROM idempotency_keys WHERE tenant_id=? AND key=?')
        .get(actor.tenantId, 'blocked-approval'),
    ).toBeUndefined()
  })
}
test('keeps default admin batch approval without granting direct posting', async (t) => {
  const { admin, inventory, staging, batch } = await setup(t)
  expect((await inventory.snapshot(admin)).permissions).not.toContain('document.post')
  expect((await staging.approveBatch(admin, batch.id, 'allowed-approval')).status).toBe('approved')
})
test('admin export respects accounting.read revocation for otherwise unavailable data', async (t) => {
  const { db, admin, inventory, deny } = await setup(t)
  const service = createInventoryExportService(db, inventory)
  const request = { datasets: ['purchase_orders'] }
  expect((await service.query(admin, request)).datasets.purchase_orders).toBeDefined()
  deny('accounting.read')
  await expect(service.query(admin, request)).rejects.toThrow(
    expect.objectContaining({ code: 'FORBIDDEN' }),
  )
})
