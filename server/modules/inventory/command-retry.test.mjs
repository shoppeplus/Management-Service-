// @vitest-environment node
import { randomUUID } from 'node:crypto'
import { expect } from 'vitest'
import { fixture, test } from './test-fixture.mjs'

test('a failed post-commit refresh can be retried without posting stock twice', async (t) => {
  const { db, actor, command, document, sku } = await fixture(t)
  const id = await document('receipt', [{ skuId: sku, quantity: 1, unitCost: 100 }])
  await command('document.approve', { id })
  const exec = db.exec.bind(db)
  const events = []
  db.tenantWriter = (tenantId) => {
    expect(tenantId).toBe(actor.tenantId)
    return { exec: (sql) => db.exec(sql) }
  }
  db.exec = (sql) => {
    events.push(sql)
    if (sql === 'BEGIN') throw new Error('Read unavailable')
    exec(sql)
  }
  const key = randomUUID()
  const post = () => command('document.post', { id }, key)
  await expect(post()).rejects.toThrow(
    expect.objectContaining({ status: 503, code: 'SNAPSHOT_UNAVAILABLE' }),
  )
  expect(events).toEqual(['BEGIN IMMEDIATE', 'COMMIT', 'BEGIN'])
  db.exec = exec
  expect((await post()).result.id).toBe(id)
  expect(
    db
      .prepare('SELECT quantity FROM ledger WHERE tenant_id=? AND document_id=?')
      .all(actor.tenantId, id),
  ).toEqual([{ quantity: 1 }])
})
