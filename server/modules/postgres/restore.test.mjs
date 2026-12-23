// @vitest-environment node
import { execFileSync } from 'node:child_process'
import { randomUUID } from 'node:crypto'
import { once } from 'node:events'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { expect, it, vi } from 'vitest'
import { openDatabase } from '../../database.mjs'
import { createInventoryServer, hashToken } from '../../http.mjs'
import { createAccounts } from '../accounts/service.mjs'
import { createInventory } from '../inventory/service.mjs'

// Run npm test -- server/modules/postgres/restore.test.mjs with a fresh database
// per run. The CLI commits the snapshot, so never share the other PG suite's target.
const url = process.env.SMARTSALES_TEST_RESTORE_URL
const origin = 'http://127.0.0.1:5173'

it.runIf(url)(
  'serves restored inventory and safely retries a posting across cutover',
  async ({ onTestFinished }) => {
    const target = new URL(url)
    if (
      target.hostname !== '127.0.0.1' ||
      target.search ||
      !/^\/smartsales_test_[a-z0-9]+$/.test(target.pathname)
    )
      throw new Error('Use an isolated empty loopback test database')
    onTestFinished(() => vi.unstubAllEnvs())
    vi.stubEnv('NODE_ENV', 'test')
    vi.stubEnv('ALLOW_PUBLIC_REGISTRATION', 'true')
    const source = openDatabase()
    onTestFinished(() => source.close())
    const credentials = { email: 'restore@example.test', password: randomUUID() + 'Aa1!' }
    const { actor } = await createAccounts(source).register({
      ...credentials,
      companyName: 'Kho thử nghiệm',
      name: 'Test Owner',
    })
    const oldToken = randomUUID() + randomUUID()
    source
      .prepare(
        'INSERT INTO access_tokens(token_hash,user_id,tenant_id,expires_at,created_at) VALUES(?,?,?,?,?)',
      )
      .run(
        hashToken(oldToken),
        actor.userId,
        actor.tenantId,
        '2099-01-01T00:00:00.000Z',
        new Date().toISOString(),
      )
    const inventory = createInventory(source)
    const command = async (action, input, key = randomUUID()) =>
      (await inventory.command(actor, action, input, key)).result
    const warehouseId = (await inventory.snapshot(actor)).warehouses[0].id
    const skuId = (
      await command('sku.create', {
        sku: 'RESTORE',
        name: 'Thiết bị',
        cost: 500,
        reorderPoint: 2,
      })
    ).id
    const receipt = { type: 'receipt', warehouseId, lines: [{ skuId, quantity: 7, unitCost: 500 }] }
    const { id } = await command('document.create', receipt)
    await command('document.approve', { id })
    const key = randomUUID()
    await command('document.post', { id }, key)
    const hold = await command('reservation.create', {
      warehouseId,
      skuId,
      quantity: 2,
      reference: 'RESTORE',
    })
    const next = await command('document.create', receipt)
    await command('document.approve', { id: next.id })

    const dir = mkdtempSync(join(tmpdir(), 'smartsales-restore-'))
    onTestFinished(() => rmSync(dir, { recursive: true, force: true }))
    const path = join(dir, 'snapshot.db')
    source.prepare('VACUUM INTO ?').run(path)
    vi.stubEnv('NODE_ENV', 'staging')
    vi.stubEnv('DATABASE_URL', url)
    vi.stubEnv('ALLOW_SQLITE_IN_PRODUCTION', 'false')
    execFileSync(
      process.execPath,
      [
        '--experimental-sqlite',
        fileURLToPath(new URL('./restore.mjs', import.meta.url)),
        path,
        actor.tenantId,
      ],
      { timeout: 30000 },
    )

    const db = openDatabase()
    onTestFinished(() => db.close())
    const server = createInventoryServer({
      db,
      inventory: createInventory(db),
      allowedOrigins: [origin],
    })
    server.listen(0, '127.0.0.1')
    await once(server, 'listening')
    onTestFinished(() => new Promise((resolve) => server.close(resolve)))
    const base = 'http://127.0.0.1:' + server.address().port + '/api/v1/'
    const snapshot = base + 'inventory/snapshot'
    expect(
      (await fetch(snapshot, { headers: { authorization: 'Bearer ' + oldToken } })).status,
    ).toBe(401)
    const login = await fetch(base + 'auth/login', {
      method: 'POST',
      headers: { 'content-type': 'application/json', origin },
      body: JSON.stringify(credentials),
    })
    expect(login.status).toBe(200)
    expect((await login.json()).actor).toEqual(actor)
    const cookie = login.headers.get('set-cookie').split(';')[0]
    async function post(documentId, requestKey) {
      const response = await fetch(base + 'inventory/commands', {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          origin,
          cookie,
          'idempotency-key': requestKey,
        },
        body: JSON.stringify({ action: 'document.post', input: { id: documentId } }),
      })
      expect(response.status).toBe(200)
    }
    async function checkStock(entries) {
      const response = await fetch(snapshot, { headers: { cookie } })
      expect(response.status).toBe(200)
      const data = await response.json()
      expect(data.balances).toMatchObject([
        { skuId, onHand: entries * 7, inventoryValue: entries * 3500 },
      ])
      expect(data.balances[0].reserved).toBe(2)
      expect(data.ledger).toHaveLength(entries + 1)
      expect(data.ledger[0].sequence).toBe(entries + 1)
      expect(data.ledger.filter((row) => row.reservationId)).toEqual([
        expect.objectContaining({
          kind: 'reserved',
          reservationId: hold.id,
          reservedDelta: 2,
          reservedAfter: 2,
        }),
      ])
    }
    await checkStock(1)
    await post(id, key)
    await checkStock(1)
    const newKey = randomUUID()
    await post(next.id, newKey)
    await post(next.id, newKey)
    await checkStock(2)
  },
  60000,
)
