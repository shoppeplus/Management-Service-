import { randomBytes, randomUUID } from 'node:crypto'
import { once } from 'node:events'
import { expect } from 'vitest'
import { createInventoryServer, hashToken } from '../../http.mjs'
import { fixture, test } from './test-fixture.mjs'

test('validates command envelopes before acquiring a tenant writer', async (t) => {
  const { db, actor, inventory } = await fixture(t)
  let writes = 0
  db.tenantWriter = () => {
    writes++
  }
  for (const [action, input] of [
    [123, {}],
    [null, {}],
    ['warehouse.create', []],
    ['warehouse.create', null],
  ]) {
    await expect(inventory.command(actor, action, input, randomUUID())).rejects.toThrow(
      expect.objectContaining({ status: 422, code: 'INVALID_COMMAND' }),
    )
  }
  expect(writes).toBe(0)
})

test('rejects invalid session and command payloads without leaking a cookie or consuming a retry key', async (t) => {
  const { db, actor, inventory } = await fixture(t)
  const token = randomBytes(32).toString('hex')
  db.prepare(
    'INSERT INTO access_tokens(token_hash,user_id,tenant_id,expires_at,created_at) VALUES(?,?,?,?,?)',
  ).run(
    hashToken(token),
    actor.userId,
    actor.tenantId,
    new Date(Date.now() + 3600000).toISOString(),
    new Date().toISOString(),
  )
  const server = createInventoryServer({ db, inventory })
  server.listen(0, '127.0.0.1')
  await once(server, 'listening')
  try {
    const key = randomUUID()
    const post = (path, body, authenticated = false) =>
      fetch('http://127.0.0.1:' + server.address().port + '/api/v1/' + path, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(authenticated ? { Authorization: 'Bearer ' + token, 'Idempotency-Key': key } : {}),
        },
        body: JSON.stringify(body),
      })
    for (const [body, status] of [
      [{ token, tenantId: 'tenant-b' }, 400],
      [{}, 401],
      [{ token: [] }, 401],
      [{ token: 'a'.repeat(513) }, 401],
    ]) {
      const response = await post('auth/session', body)
      expect(response.status).toBe(status)
      expect(response.headers.has('set-cookie')).toBe(false)
      expect(await response.text()).not.toContain(token)
    }
    const login = await post('auth/session', { token })
    expect(login.status).toBe(200)
    expect(login.headers.has('set-cookie')).toBe(true)
    const valid = { action: 'warehouse.create', input: { code: 'QA-NEW', name: 'QA' } }
    for (const [body, status] of [
      [{ ...valid, tenantId: 'tenant-b' }, 400],
      [{ ...valid, action: 12 }, 422],
      [{ ...valid, input: [] }, 422],
    ]) {
      const response = await post('inventory/commands', body, true)
      expect(response.status).toBe(status)
    }
    const first = await post('inventory/commands', valid, true)
    expect(first.status).toBe(200)
    const retry = await post('inventory/commands', valid, true)
    expect((await retry.json()).result.id).toBe((await first.json()).result.id)
  } finally {
    await new Promise((resolve) => server.close(resolve))
  }
})
